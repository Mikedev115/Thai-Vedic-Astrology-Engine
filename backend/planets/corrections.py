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
    if planet_name == "Mercury" and preset != 0.0:
        if speed < 0:  # สถานะ พักร (Retrograde - เดินถอยหลัง)
            # ในช่วงพุธพักร ค่าเยื้องโบราณกับ Lahiri จะห่างกันสูงสุดถึงประมาณ -27.3 องศา
            # เราใช้ความเร็วในการปรับแก้เชิงคณิตศาสตร์อย่างเป็นระบบเพื่อให้ตรงกับมายโหรรา (สุริยยาตร์ไทย)
            return preset + (speed * 28.0)
        elif speed < 0.25:  # สถานะ มนทร์ / หยุด (Slow / Stationary - เดินช้าหรือเกือบหยุด)
            # ค่อยๆ ดึงมุมดาวแบบลาดเอียง (Linear interpolation) เพื่อความสมูท
            return preset + (speed - 0.25) * 10.0
        else:  # สถานะปกติ หรือ เสริด (Fast - เดินเร็ว)
            return preset

    return preset

def apply_correction(mode, planet_name, longitude, speed=0.0):
    """
    นำค่าปรับแก้จาก Preset มาคำนวณ
    """
    offset = get_preset_correction(mode, planet_name, speed)
    return (longitude + offset) % 360
