"""Run the standalone campaign suite during repository validation."""
from pathlib import Path
import subprocess
import sys
import unittest


class RetentionModule(unittest.TestCase):
    def test_standalone_suite(self):
        folder = Path(__file__).resolve().parents[1] / "retention_lift"
        subprocess.run([sys.executable, "-m", "unittest", "test_retention_lift"],
                       cwd=folder, check=True)
