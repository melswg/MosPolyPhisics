"""Allowed Simplik parts; clients store choices, never arbitrary image markup."""

from typing import Literal

from pydantic import BaseModel, ConfigDict


class AvatarConfig(BaseModel):
    model_config = ConfigDict(extra="forbid")
    color: Literal["purple", "blue", "mint", "pink", "gold", "snow"] = "purple"
    face: Literal["smile", "wink", "wow", "happy"] = "smile"
    outfit: Literal["none", "labcoat", "hoodie", "winter_sweater", "winter_scarf"] = "none"
    accessory: Literal["none", "glasses", "goggles", "headphones", "snowflake"] = "none"
    hat: Literal["none", "graduate", "space", "winter_hat", "santa_hat"] = "none"
    snowflake_color: Literal["ice", "lilac", "rose", "gold"] = "ice"


AVATAR_OPTIONS = {
    "color": {"label": "Цвет", "choices": [["purple", "Фиолетовый"], ["blue", "Голубой"], ["mint", "Мятный"], ["pink", "Розовый"], ["gold", "Золотой"]]},
    "face": {"label": "Выражение лица", "choices": [["smile", "Улыбка"], ["wink", "Подмигивание"], ["wow", "Удивление"], ["happy", "Радость"]]},
    "outfit": {"label": "Одежда", "choices": [["none", "Без одежды"], ["labcoat", "Лабораторный халат"], ["hoodie", "Худи с атомом"]]},
    "accessory": {"label": "Аксессуар", "choices": [["none", "Без аксессуара"], ["glasses", "Очки"], ["goggles", "Защитные очки"], ["headphones", "Наушники"]]},
    "hat": {"label": "Головной убор", "choices": [["none", "Без головного убора"], ["graduate", "Академическая шапочка"], ["space", "Скафандр"]]},
}

AVATAR_PRESETS = [
    {"label": "Классический", "config": AvatarConfig().model_dump()},
    {"label": "В лаборатории", "config": AvatarConfig(color="mint", outfit="labcoat", accessory="goggles").model_dump()},
    {"label": "Космонавт", "config": AvatarConfig(color="blue", face="wow", hat="space").model_dump()},
    {"label": "Квантовый студент", "config": AvatarConfig(color="gold", face="wink", outfit="hoodie", hat="graduate").model_dump()},
]

AVATAR_OPTIONS["color"]["choices"].append(["snow", "Снежный"])
AVATAR_OPTIONS["outfit"]["choices"].extend([["winter_sweater", "Зимний свитер"], ["winter_scarf", "Тёплый шарф"]])
AVATAR_OPTIONS["accessory"]["choices"].append(["snowflake", "Снежинка"])
AVATAR_OPTIONS["hat"]["choices"].extend([["winter_hat", "Вязаная шапка"], ["santa_hat", "Новогодняя шапочка"]])
AVATAR_OPTIONS["snowflake_color"] = {"label": "Оттенок снежинки", "choices": [["ice", "Ледяной"], ["lilac", "Сиреневый"], ["rose", "Розовый"], ["gold", "Золотой"]]}
AVATAR_PRESETS.extend([
    {"label": "Снежный Симплик", "config": AvatarConfig(color="snow", outfit="winter_scarf", hat="winter_hat", accessory="snowflake").model_dump()},
    {"label": "Новогодний Симплик", "config": AvatarConfig(outfit="winter_sweater", hat="santa_hat", accessory="snowflake", snowflake_color="gold").model_dump()},
])
