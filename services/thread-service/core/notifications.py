import re

def extract_mentions(content: str) -> list[str]:
    """Extracts @username mentions from text."""
    return re.findall(r'@(\w+)', content)