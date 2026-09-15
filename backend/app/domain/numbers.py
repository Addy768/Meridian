import math


def half_up(x: float, ndigits: int = 0) -> float | int:
    """Round half away from zero for positives, like JavaScript's Math.round.

    Python's round() uses banker's rounding (122.5 -> 122), which made the API and the
    web's mock mode disagree by a dollar on some lines.
    """
    scale = 10**ndigits
    value = math.floor(x * scale + 0.5) / scale
    return int(value) if ndigits == 0 else value
