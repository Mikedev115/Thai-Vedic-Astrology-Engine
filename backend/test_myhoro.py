import sys
import os

sys.path.append(os.path.dirname(os.path.abspath(__file__)))

from models.birth_data import BirthData
from api.routes.chart import calculate_birth_chart

def main():
    data = BirthData(
        name="ตันหยง",
        year=2010,
        month=12,
        day=15,
        hour=6,
        minute=47,
        second=0,
        lat=15.297,
        lon=104.831,
        timezone="Asia/Bangkok",
        ayanamsa_mode="MYHORO",
        node_type="TRUE",
        node_mode="mean",
        ketu_mode="vedic",
        house_system="Whole Sign",
        aspect_orb=5.0
    )
    chart = calculate_birth_chart(data)
    print("=================== Mode: MYHORO ===================")
    print(f"Lagna: Sign = {chart['lagna']['sign']} (deg = {chart['lagna']['degree_in_sign']:.4f})")
    for name, p_data in chart["planets"].items():
        if name in ["Sun", "Moon", "Mars", "Mercury", "Jupiter", "Venus", "Saturn", "Rahu", "Ketu"]:
            print(f"{name:<8}: Longitude = {p_data['longitude']:>9.4f} | Sign = {p_data['sign']} | House = {p_data.get('house', 'N/A')}")

if __name__ == "__main__":
    main()
