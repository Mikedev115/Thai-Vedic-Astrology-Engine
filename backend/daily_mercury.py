import sys
import os
import swisseph as swe

sys.path.append(os.path.dirname(os.path.abspath(__file__)))

from core.time_utils import get_julian_date
from core.ayanamsa import set_ayanamsa

def check_mercury():
    set_ayanamsa("LAHIRI")
    print("Daily Sidereal Lahiri Positions of Mercury & Sun in Dec 2010:")
    print(f"{'Date':<12} | {'Sun Longitude':<13} | {'Sun Sign':<8} | {'Mercury Longitude':<17} | {'Mercury Sign':<12} | {'Is Retrograde':<13}")
    print("-" * 90)
    for day in range(1, 32):
        jd = get_julian_date(2010, 12, day, 6, 47, 0)
        # Calculate Sun
        res_sun, _ = swe.calc_ut(jd, swe.SUN, swe.FLG_SIDEREAL)
        sun_lon = res_sun[0]
        sun_sign = int(sun_lon / 30) + 1
        
        # Calculate Mercury
        res_merc, _ = swe.calc_ut(jd, swe.MERCURY, swe.FLG_SIDEREAL)
        merc_lon = res_merc[0]
        merc_speed = res_merc[3]
        merc_sign = int(merc_lon / 30) + 1
        is_retro = merc_speed < 0
        
        print(f"Dec {day:02d}, 2010 | {sun_lon:>9.4f} deg | Sign {sun_sign:<2} | {merc_lon:>13.4f} deg | Sign {merc_sign:<2} | {is_retro}")

if __name__ == "__main__":
    check_mercury()
