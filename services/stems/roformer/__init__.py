"""BS-RoFormer (Lu et al., 2023) as ZFTurbo's Music-Source-Separation-Training has it, MIT (LICENSE here), itself
after lucidrains/BS-RoFormer (MIT). attend.py and bs_roformer.py are copied unchanged from commit
dfb586a162cf498a7e2b16ae9bf14c58d8b5ec3e (19 Dec 2026) of github.com/ZFTurbo/Music-Source-Separation-Training,
models/bs_roformer/, but for the one import made relative. Song Studio's separation (../separator.py) uses it."""

from .bs_roformer import BSRoformer

__all__ = ["BSRoformer"]
