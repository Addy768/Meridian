import re
import unicodedata


def slugify(name: str) -> str:
    ascii_name = unicodedata.normalize("NFKD", name).encode("ascii", "ignore").decode()
    return re.sub(r"[^a-z0-9]+", "-", ascii_name.lower()).strip("-")


def split_city(name: str) -> tuple[str, str]:
    parts = [p.strip() for p in name.split(",")]
    return parts[0], parts[-1] if len(parts) > 1 else ""
