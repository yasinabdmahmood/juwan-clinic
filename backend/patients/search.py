"""Arabic-aware text normalization so that spelling variants match.

أحمد / احمد / إحمد all become "احمد"; فاطمة / فاطمه become "فاطمه";
diacritics and tatweel are dropped; Arabic-Indic digits become 0-9.
"""
import re

_DIACRITICS = re.compile(r"[\u0610-\u061A\u064B-\u065F\u0670\u06D6-\u06ED\u0640]")
_MAP = str.maketrans({
    "أ": "ا", "إ": "ا", "آ": "ا", "ٱ": "ا",
    "ة": "ه",
    "ى": "ي", "ئ": "ي",
    "ؤ": "و",
    "٠": "0", "١": "1", "٢": "2", "٣": "3", "٤": "4",
    "٥": "5", "٦": "6", "٧": "7", "٨": "8", "٩": "9",
    "۰": "0", "۱": "1", "۲": "2", "۳": "3", "۴": "4",
    "۵": "5", "۶": "6", "۷": "7", "۸": "8", "۹": "9",
})
_SPACES = re.compile(r"\s+")


def normalize(text: str) -> str:
    if not text:
        return ""
    text = _DIACRITICS.sub("", str(text)).translate(_MAP).lower()
    return _SPACES.sub(" ", text).strip()


def tokens(query: str) -> list[str]:
    return [t for t in normalize(query).split(" ") if t]
