"""Copy authorized Telegram lessons directly into the local BBF library."""

import argparse
import asyncio
from getpass import getpass
from hashlib import sha256
import json
import os
from pathlib import Path
import re
import shutil
import sqlite3
import subprocess
import sys


CHANNEL = 'especexhshajsksgwsv'
COURSE = 'Full EsPCEx · Teorema Militar'
NODE = 'mat.geo.trigonometria'
TITLES = (
    'Fórmulas de prostaférese', 'Resolução da lista 37: fórmulas de prostaférese',
    'Equações trigonométricas', 'Resolução da lista 38: equação trigonométrica',
    'Inequação trigonométrica', 'Resolução da lista 39: inequação trigonométrica',
    'Função seno e cosseno', 'Resolução da lista 40: função seno e cosseno',
    'Função tangente', 'Resolução da lista 41: função tangente',
)
LESSONS = {f'F{n + 89:04}': f'Aula {n + 66} · {title}' for n, title in enumerate(TITLES)}
TAGS = re.compile(r'(?<!\w)#?(F\d{4})(?!\w)', re.I)
LESSON_NUMBER = re.compile(r'\baula\D{0,4}(\d{1,3})\b', re.I)
MIME_EXTENSIONS = {'video/mp4': '.mp4', 'video/webm': '.webm'}
PERMISSIONS = ('titular', 'proprio', 'licenca-livre')
CLI = Path(__file__).with_name('content-library.mjs')
REPO = CLI.resolve().parents[2]


class SyncError(Exception):
    pass


def read_json(path, default=None):
    try:
        return json.loads(path.read_text(encoding='utf-8'))
    except FileNotFoundError:
        return default


def write_json(path, data):
    temp = path.with_suffix('.tmp')
    temp.write_text(json.dumps(data, ensure_ascii=False) + '\n', encoding='utf-8')
    temp.replace(path)


def origin_id(tag):
    return f'telegram:{CHANNEL}:{tag}'


def item_id(tag):
    return sha256(f'{COURSE}\n{origin_id(tag)}'.encode()).hexdigest()


def pending_tags(store):
    inventory = read_json(store / 'inventory.json', {})
    items = inventory.get('items', {})
    objects = inventory.get('objects', {})
    pending = set()
    for tag in LESSONS:
        entry = items.get(item_id(tag), {})
        digest = entry.get('hash', '')
        size = objects.get(digest, {}).get('bytes')
        if entry.get('state') == 'disponível' and re.fullmatch(r'[a-f0-9]{64}', digest):
            path = store / 'objects' / digest
            if path.is_file() and path.stat().st_size == size:
                continue
        pending.add(tag)
    return pending


def message_tag(message):
    caption = message.raw_text or ''
    tags = {tag.upper() for tag in TAGS.findall(caption)}
    if len(tags) != 1 or not message.video:
        return None
    tag = tags.pop()
    number = LESSON_NUMBER.search(caption)
    return tag if not number or int(number[1]) == int(tag[1:]) - 23 else None


async def find_messages(client, pending):
    channel = await client.get_entity(CHANNEL)
    if (getattr(channel, 'username', None) or '').casefold() != CHANNEL:
        raise SyncError('O Telegram retornou um canal diferente do piloto.')
    if getattr(channel, 'noforwards', False):
        raise SyncError('O canal restringe cópias. O lote foi interrompido.')
    matches = {tag: [] for tag in pending}
    async for message in client.iter_messages(channel, limit=250):
        tag = message_tag(message)
        if tag in pending:
            matches[tag].append(message)
    for tag in sorted(pending):
        if not matches[tag]:
            async for message in client.iter_messages(channel, search=tag, limit=20):
                if message_tag(message) == tag:
                    matches[tag].append(message)
    return matches


def run_library(*args):
    result = subprocess.run(['node', str(CLI), *map(str, args)], capture_output=True, text=True, encoding='utf-8')
    if result.returncode:
        raise SyncError(result.stderr.strip() or 'O importador do BBF interrompeu a operação.')
    return json.loads(result.stdout)


async def import_message(client, store, staging, permission, tag, message):
    if getattr(message, 'noforwards', False):
        raise SyncError('mensagem com cópia restringida')
    extension = MIME_EXTENSIONS.get(message.video.mime_type)
    size = message.video.size
    if not extension or not isinstance(size, int) or size <= 0:
        raise SyncError('arquivo de vídeo incompatível ou sem tamanho declarado')
    filename = f'Aula {int(tag[1:]) - 23} - Trigonometria - {tag}{extension}'
    reference = f'{message.id}-{filename}'
    media = staging / reference
    if not media.is_file() or media.stat().st_size != size:
        partial = media.with_suffix('.part')
        reusable = partial.stat().st_size if partial.is_file() else 0
        if shutil.disk_usage(staging).free + reusable < size * 2:
            raise SyncError('espaço em disco insuficiente para baixar e validar o vídeo')
        last_step = 0

        def progress(received, total):
            nonlocal last_step
            step = (received * 10) // (total or size)
            if step > last_step:
                last_step = step
                print(f'{tag} · download {min(step * 10, 100)}%', flush=True)

        with partial.open('wb') as handle:
            await client.download_media(message, file=handle, progress_callback=progress)
        if partial.stat().st_size != size:
            raise SyncError('download incompleto; o arquivo não foi importado')
        partial.replace(media)

    manifest = staging / 'manifest.json'
    write_json(manifest, {'format': 'bbf-content-manifest-v1', 'items': [
        {'ref': reference, 'originId': origin_id(tag), 'title': LESSONS[tag]},
    ]})
    result = await asyncio.to_thread(run_library, 'import', '--store', store, '--input', manifest,
                                    '--source', COURSE, '--permission', permission, '--limit', '1')
    if result and result[0]['state'] == 'falha':
        raise SyncError(result[0]['error'])
    await asyncio.to_thread(run_library, 'approve', '--store', store, '--id', item_id(tag),
                            '--node', NODE, '--module', 'Trigonometria')
    media.unlink()


async def sync_once(client, store, staging, permission):
    pending = pending_tags(store)
    if not pending:
        return set()
    matches = await find_messages(client, pending)
    for tag in sorted(pending):
        messages = matches[tag]
        if len(messages) != 1:
            print(f'{tag} · {"mais de um vídeo com a tag" if messages else "vídeo ausente no histórico consultado"}', flush=True)
            continue
        try:
            print(f'Importando {tag} · {LESSONS[tag]}', flush=True)
            await import_message(client, store, staging, permission, tag, messages[0])
            print(f'{tag} · disponível no BBF', flush=True)
        except SyncError as error:
            print(f'{tag} · {error}', file=sys.stderr, flush=True)
    return pending_tags(store)


def prompt_app(permission):
    if not sys.stdin.isatty():
        raise SyncError('Use um terminal interativo para configurar o Telegram.')
    print('Use o API ID e o API hash do seu aplicativo em https://my.telegram.org/apps.')
    app_id = input('API ID: ').strip()
    app_hash = getpass('API hash: ').strip()
    if not app_id.isdecimal() or not re.fullmatch(r'[a-fA-F0-9]{32}', app_hash):
        raise SyncError('API ID ou API hash em formato inválido.')
    return {'api_id': int(app_id), 'api_hash': app_hash, 'permission': permission}


async def main(args, staging):
    from telethon import TelegramClient
    from telethon.errors import FloodWaitError

    config_path = staging / 'config.json'
    config = read_json(config_path)
    if not config:
        if not args.setup or not args.permission:
            raise SyncError('Primeira execução. Use --setup --permission com a permissão de cópia aplicável.')
        config = prompt_app(args.permission)

    session_path = staging / 'telegram'
    client = TelegramClient(str(session_path), config['api_id'], config['api_hash'], flood_sleep_threshold=0)
    client.session.save_entities = False
    try:
        await client.connect()
        if not await client.is_user_authorized():
            if not args.setup or not sys.stdin.isatty():
                raise SyncError('Inicie ou renove sua sessão no terminal usando --setup.')
            await client.start(phone=lambda: getpass('Telefone com DDI: '),
                               password=lambda: getpass('Senha da verificação em duas etapas: '),
                               code_callback=lambda: getpass('Código enviado pelo Telegram: '))
        if not config_path.exists():
            write_json(config_path, config)
        while True:
            try:
                pending = await sync_once(client, args.store, staging, config['permission'])
                print(f'Piloto · {len(LESSONS) - len(pending)}/{len(LESSONS)} aulas disponíveis.', flush=True)
                if not pending or not args.watch:
                    return 0 if not pending else 1
                await asyncio.sleep(300)
            except FloodWaitError as error:
                retry_after = error.seconds + 1
                print(f'Telegram solicitou uma pausa de {retry_after} s.', file=sys.stderr, flush=True)
                if not args.watch:
                    return 1
                await asyncio.sleep(retry_after)
            except (OSError, TimeoutError):
                if not args.watch:
                    raise
                print('A conexão ou o disco falhou. Nova tentativa em 5 minutos.', file=sys.stderr, flush=True)
                await asyncio.sleep(300)
    finally:
        await client.disconnect()


def cli():
    parser = argparse.ArgumentParser(description='Sincroniza o lote privado de Trigonometria do Teorema Militar.')
    parser.add_argument('--store', type=Path, default=Path.home() / '.bbf-private-library')
    parser.add_argument('--setup', action='store_true', help='Configura ou renova a sessão do Telegram.')
    parser.add_argument('--permission', choices=PERMISSIONS, help='Permissão de cópia confirmada para o piloto.')
    parser.add_argument('--watch', action='store_true', help='Verifica pendências a cada 5 min até completar o lote.')
    args = parser.parse_args()
    if args.permission and not args.setup:
        parser.error('Use --permission com --setup.')
    args.store = args.store.expanduser().resolve()
    staging = (args.store / 'telegram-inbox').resolve()
    if staging.parent != args.store or REPO in staging.parents or any(
        (parent / '.git').exists() for parent in staging.parents
    ):
        parser.error('Escolha uma pasta privada fora de repositórios e sem redirecionar telegram-inbox.')
    if not shutil.which('node') or not shutil.which('ffprobe'):
        parser.error('Instale Node.js e FFprobe e adicione ambos ao PATH.')
    os.umask(0o077)
    try:
        if not pending_tags(args.store):
            print(f'Piloto · {len(LESSONS)}/{len(LESSONS)} aulas disponíveis.')
            return 0
        staging.mkdir(parents=True, exist_ok=True, mode=0o700)
        with sqlite3.connect(staging / 'sync-lock.sqlite', timeout=0) as lock:
            try:
                lock.execute('BEGIN EXCLUSIVE')
            except sqlite3.OperationalError as error:
                raise SyncError('A pasta privada está em uso por outro sincronizador.') from error
            return asyncio.run(main(args, staging))
    except KeyboardInterrupt:
        print('\nSincronização pausada. Execute novamente para continuar.', file=sys.stderr)
        return 130
    except ModuleNotFoundError as error:
        if error.name == 'telethon':
            print('Instale o cliente com python -m pip install "Telethon>=1.40,<2".', file=sys.stderr)
            return 1
        raise
    except SyncError as error:
        print(error, file=sys.stderr)
        return 1
    except Exception as error:
        print(f'Sincronização interrompida ({type(error).__name__}).', file=sys.stderr)
        return 1


if __name__ == '__main__':
    sys.exit(cli())
