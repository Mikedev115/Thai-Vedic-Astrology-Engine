"""
ไฟล์สำหรับปรับจูนองศาดาวรายดวง (Manual Planet Tuning Presets)
"""

# สูตร ลาหิรีผสมสุริยาต (HYBRID)
PLANET_HYBRID = {
    "Sun": -0.41,
    "Moon": 2.95,
    "Mars": 0.17,
    "Mercury": 6.17,
    "Jupiter": 1.19,
    "Venus": -2.15,
    "Saturn": 0.0,
    "Rahu": -0.68,
    "Ketu": 6.22,
    "Uranus": 0.08
}

# สูตร มายโหรรา (MYHORO)
PLANET_MYHORO = {
    "Sun": -0.41,
    "Moon": 2.95,
    "Mars": 0.17,
    "Mercury": 6.17,
    "Jupiter": 1.19,
    "Venus": -2.15,
    "Saturn": -3.29,
    "Rahu": -0.68,
    "Ketu": 16.42,
    "Uranus": 0.08
}

def get_preset_correction(mode, planet_name, speed=0.0):
    """
    ดึงค่าปรับแก้ตามโหมดปฏิทินและชื่อดาว โดยปรับแก้เพิ่มเติมหากโคจรวิปริต (พักร/มนทร์/เสริด)
    """
    preset = 0.0
    if mode == "HYBRID":
        preset = PLANET_HYBRID.get(planet_name, 0.0)
    elif mode == "MYHORO":
        preset = PLANET_MYHORO.get(planet_name, 0.0)
    else:
        return 0.0

    # การคำนวณแปรผันตามอัตราการโคจรจริงดาราศาสตร์เทียบสุริยาตร์ไทย (เป็นหลักเป็นแหล่งและเสถียรที่สุด)
    if preset != 0.0:
        if planet_name == "Mercury":
            if speed < 0:  # สถานะ พักร (Retrograde)
                return preset + (speed * 28.0)
            elif speed < 0.25:  # สถานะ มนทร์ / หยุด
                return preset + (speed - 0.25) * 10.0
        elif planet_name == "Venus":
            if speed < 0:  # สถานะ พักร
                return preset + (speed * 20.0)
            elif speed < 0.25:  # สถานะ มนทร์ / หยุด
                return preset + (speed - 0.25) * 8.0
        elif planet_name == "Mars":
            if speed < 0:  # สถานะ พักร
                return preset + (speed * 15.0)
            elif speed < 0.10:  # สถานะ มนทร์ / หยุด
                return preset + (speed - 0.10) * 5.0
        elif planet_name == "Jupiter":
            if speed < 0:  # สถานะ พักร
                return preset + (speed * 80.0)
            elif speed < 0.02:  # สถานะ มนทร์ / หยุด
                return preset + (speed - 0.02) * 20.0
        elif planet_name == "Saturn":
            if speed < 0:  # สถานะ พักร
                return preset + (speed * 150.0)
            elif speed < 0.01:  # สถานะ มนทร์ / หยุด
                return preset + (speed - 0.01) * 40.0

    return preset

def apply_correction(mode, planet_name, longitude, speed=0.0):
    """
    นำค่าปรับแก้จาก Preset มาคำนวณ
    """
    offset = get_preset_correction(mode, planet_name, speed)
    return (longitude + offset) % 360
