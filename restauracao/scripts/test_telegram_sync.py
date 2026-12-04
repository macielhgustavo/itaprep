import contextlib
import importlib.util
import io
from pathlib import Path
import subprocess
from tempfile import TemporaryDirectory
from types import SimpleNamespace
import unittest


spec = importlib.util.spec_from_file_location('telegram_sync', Path(__file__).with_name('telegram-sync.py'))
sync = importlib.util.module_from_spec(spec)
spec.loader.exec_module(sync)


def video(tag='F0089', *, message_id=50, content=b'abc', caption=None, protected=False, declared=None):
    return SimpleNamespace(id=message_id, raw_text=caption or f'#{tag}', body=content,
                           noforwards=protected, video=SimpleNamespace(mime_type='video/mp4',
                                                                      size=declared or len(content)))


class Telegram:
    def __init__(self, messages=(), old_messages=(), protected=False):
        self.messages = messages
        self.old_messages = old_messages
        self.protected = protected
        self.downloads = []
        self.lookups = []

    async def get_entity(self, channel):
        self.lookups.append(channel)
        return SimpleNamespace(username=channel, noforwards=self.protected)

    async def iter_messages(self, channel, limit, search=None):
        for message in self.old_messages if search else self.messages:
            if not search or search in message.raw_text:
                yield message

    async def download_media(self, message, file, progress_callback):
        self.downloads.append(message.id)
        file.write(message.body)
        progress_callback(len(message.body), message.video.size)


class TelegramImportTests(unittest.IsolatedAsyncioTestCase):
    def setUp(self):
        self.folder = TemporaryDirectory()
        self.addCleanup(self.folder.cleanup)
        self.store = Path(self.folder.name)
        self.staging = self.store / 'telegram-inbox'
        self.staging.mkdir()

    async def sync(self, client):
        with contextlib.redirect_stdout(io.StringIO()), contextlib.redirect_stderr(io.StringIO()):
            return await sync.sync_once(client, self.store, self.staging, 'proprio')

    def mp4(self):
        path = self.store / 'fixture.mp4'
        subprocess.run(['ffmpeg', '-nostdin', '-v', 'error', '-f', 'lavfi', '-i',
                        'color=c=black:s=64x64:r=10', '-t', '1', '-c:v', 'libx264',
                        '-pix_fmt', 'yuv420p', str(path)], check=True)
        return path.read_bytes()

    async def test_identifies_selected_channel_tags_and_looks_up_older_lessons(self):
        client = Telegram([video(caption='Aula 66 #f0089'), video('F0090', caption='Aula 19 #F0090'),
                           video('F0091', caption='#F0091 #F0199'), video('F0099')],
                          [video('F0090', caption='Aula 67 #F0090')])
        matches = await sync.find_messages(client, {'F0089', 'F0090', 'F0091'})
        self.assertEqual({tag: len(messages) for tag, messages in matches.items()},
                         {'F0089': 1, 'F0090': 1, 'F0091': 0})
        self.assertEqual(client.lookups, [sync.CHANNEL])

    async def test_protected_channel_stops_and_protected_or_ambiguous_messages_are_skipped(self):
        with self.assertRaisesRegex(sync.SyncError, 'canal restringe'):
            await self.sync(Telegram(protected=True))
        client = Telegram([video(protected=True), video('F0090'), video('F0090', message_id=51)])
        self.assertEqual(await self.sync(client), set(sync.LESSONS))
        self.assertEqual(client.downloads, [])
        self.assertEqual(list(self.staging.iterdir()), [])

    async def test_incomplete_file_is_never_imported(self):
        client = Telegram([video(content=b'abc', declared=40)])
        self.assertEqual(await self.sync(client), set(sync.LESSONS))
        self.assertFalse((self.store / 'inventory.json').exists())
        self.assertEqual(len(list(self.staging.glob('*.part'))), 1)

    async def test_real_importer_approves_and_retry_does_not_download_again(self):
        client = Telegram([video(content=self.mp4()), video('F0099', message_id=99)])
        expected = set(sync.LESSONS) - {'F0089'}
        self.assertEqual(await self.sync(client), expected)
        self.assertEqual(await self.sync(client), expected)
        self.assertEqual(client.downloads, [50])
        inventory = sync.run_library('list', '--store', self.store)
        item = inventory['items'][sync.item_id('F0089')]
        self.assertEqual(item['state'], 'disponível')
        self.assertEqual(item['node'], sync.NODE)
        self.assertEqual(item['title'], sync.LESSONS['F0089'])
        self.assertEqual(inventory['objects'][item['hash']]['mime'], 'video/mp4')
        self.assertTrue((self.store / 'objects' / item['hash']).is_file())
        self.assertEqual(list(self.staging.glob('*.mp4')), [])

    async def test_completed_staging_file_is_reused(self):
        content = self.mp4()
        (self.staging / '50-Aula 66 - Trigonometria - F0089.mp4').write_bytes(content)
        client = Telegram([video(content=content)])
        await self.sync(client)
        self.assertEqual(client.downloads, [])
        self.assertNotIn('F0089', sync.pending_tags(self.store))

    async def test_invalid_codec_does_not_appear_in_the_library(self):
        client = Telegram([video(content=b'invalid mp4')])
        self.assertIn('F0089', await self.sync(client))
        item = sync.run_library('list', '--store', self.store)['items'][sync.item_id('F0089')]
        self.assertEqual(item['state'], 'falha')


if __name__ == '__main__':
    unittest.main()
