import sys
import os
import swisseph as swe

sys.path.append(os.path.dirname(os.path.abspath(__file__)))

from core.time_utils import get_julian_date
from core.ayanamsa import set_ayanamsa

def check_mercury_suryayart():
    set_ayanamsa("SURYAYART")
    print("Daily Sidereal SURYAYART Positions of Mercury & Sun in Dec 2010:")
    print(f"{'Date':<12} | {'Sun Longitude':<13} | {'Sun Sign':<8} | {'Mercury Longitude':<17} | {'Mercury Sign':<12}")
    print("-" * 75)
    for day in range(1, 32):
        jd = get_julian_date(2010, 12, day, 6, 47, 0)
        # Calculate Sun
        res_sun, _ = swe.calc_ut(jd, swe.SUN, swe.FLG_SIDEREAL)
        sun_lon = res_sun[0]
        sun_sign = int(sun_lon / 30) + 1
        
        # Calculate Mercury
        res_merc, _ = swe.calc_ut(jd, swe.MERCURY, swe.FLG_SIDEREAL)
        merc_lon = res_merc[0]
        merc_sign = int(merc_lon / 30) + 1
        
        print(f"Dec {day:02d}, 2010 | {sun_lon:>9.4f} deg | Sign {sun_sign:<2} | {merc_lon:>13.4f} deg | Sign {merc_sign:<2}")

if __name__ == "__main__":
    check_mercury_suryayart()
