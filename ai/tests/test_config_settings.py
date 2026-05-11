import os
import sys
import unittest
from pathlib import Path
from unittest.mock import patch

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from app.core.config import Settings


class SettingsEnvAliasTest(unittest.TestCase):
    def test_aws_access_key_id_reads_primary_name(self) -> None:
        with patch.dict(
            os.environ,
            {
                "AWS_ACCESS_KEY_ID": "primary-key-id",
                "AWS_SECRET_ACCESS_KEY": "secret",
                "AWS_REGION": "ap-northeast-2",
                "AWS_S3_BUCKET": "bucket",
            },
            clear=False,
        ):
            settings = Settings(_env_file=None)
            self.assertEqual(settings.AWS_ACCESS_KEY_ID, "primary-key-id")

    def test_aws_access_key_id_reads_legacy_name(self) -> None:
        with patch.dict(
            os.environ,
            {
                "AWS_ACCESS_KEY": "legacy-key-id",
                "AWS_SECRET_ACCESS_KEY": "secret",
                "AWS_REGION": "ap-northeast-2",
                "AWS_S3_BUCKET": "bucket",
            },
            clear=False,
        ):
            os.environ.pop("AWS_ACCESS_KEY_ID", None)
            settings = Settings(_env_file=None)
            self.assertEqual(settings.AWS_ACCESS_KEY_ID, "legacy-key-id")


if __name__ == "__main__":
    unittest.main()
