"""Offline transport contract. Nothing in these tests contacts GitHub."""
from hashlib import sha256
from importlib.util import module_from_spec, spec_from_file_location
from pathlib import Path
from tempfile import TemporaryDirectory
import stat
import unittest
import warnings
import zipfile

spec = spec_from_file_location("receive", Path(__file__).parents[1] / "scripts/receive.py")
receive = module_from_spec(spec)
spec.loader.exec_module(receive)


class Transfer(unittest.TestCase):
    def setUp(self):
        work = TemporaryDirectory()
        self.addCleanup(work.cleanup)
        self.path = Path(work.name) / "archive.zip"
        self.out = self.path.parent / "data"
        self.obj = b"[]"
        self.name = "j/" + sha256(self.obj).hexdigest()[:32] + ".json"
        self.index = b'{"schema":1}'
        self.generation = sha256(self.index).hexdigest()

    def make(self, extra=None):
        with warnings.catch_warnings(), zipfile.ZipFile(self.path, "w", zipfile.ZIP_DEFLATED) as z:
            warnings.simplefilter("ignore", UserWarning)
            z.writestr("index.json", self.index)
            z.writestr(self.name, self.obj)
            if extra:
                z.writestr(extra, self.obj)
        self.checksum = sha256(self.path.read_bytes()).hexdigest()

    def test_accepted_only_once(self):
        self.make()
        receive.validate(self.path, self.out, self.checksum, self.generation)
        self.assertEqual((self.out / self.name).read_bytes(), self.obj)
        with self.assertRaises(ValueError):
            receive.validate(self.path, self.out, self.checksum, self.generation)

    def test_reject_unexpected_files_duplicates_and_invalid_content(self):
        for extra in ("../other", ".env", "j/private.json", self.name, "m/" + "0"*32 + ".webp"):
            with self.subTest(extra=extra):
                self.make(extra)
                with self.assertRaises(ValueError):
                    receive.validate(self.path, self.out, self.checksum, self.generation)
                self.assertFalse(self.out.exists())

    def test_reject_symbolic_link_even_with_valid_digest(self):
        linked = zipfile.ZipInfo("m/" + sha256(self.obj).hexdigest()[:32] + ".webp")
        linked.create_system = 3
        linked.external_attr = (stat.S_IFLNK | 0o777) << 16
        self.make(linked)
        with self.assertRaises(ValueError):
            receive.validate(self.path, self.out, self.checksum, self.generation)
        self.assertFalse(self.out.exists())

    def test_reject_mismatched_generation_or_delivery(self):
        self.make()
        for digest, index in (("a"*64, self.generation), (self.checksum, "b"*64)):
            with self.assertRaises(ValueError):
                receive.validate(self.path, self.out, digest, index)
            self.assertFalse(self.out.exists())
