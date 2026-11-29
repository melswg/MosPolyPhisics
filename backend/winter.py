"""Personal winter rewards; only whitelisted pages and ornaments are stored."""

import json
from sqlite3 import Row
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field, StrictInt

from backend.models import connect

PAGES = {
    "/": "Главная", "/about": "О нас", "/news": "Новости",
    "/projects": "Проекты", "/video": "Видео", "/calendar": "Физический календарь",
    "/novel": "Визуальная новелла", "/tests": "Каталог тестов",
    "/test": "Тесты по физике", "/quotes": "Викторина цитат", "/ege": "Подготовка к ЕГЭ",
}
ORNAMENTS = [
    {"id": f"ornament-{i}", "page": page, "label": label, "color": color, "shape": shape}
    for i, ((page, label), color, shape) in enumerate(zip(PAGES.items(),
        ["#ef6686", "#e4bd70", "#9cdbe8", "#b5a1f3", "#ef9980", "#96d9b5", "#eda9d8", "#ef6686", "#e4bd70", "#9cdbe8", "#b5a1f3"],
        ["ball", "star", "snowflake", "diamond", "ball", "star", "diamond", "ball", "star", "snowflake", "diamond"],
    ))
]
TOPPER = {"id": "topper", "label": "Верхушка за все страницы", "color": "#ffe292", "shape": "star"}


class VisitBody(BaseModel):
    model_config = ConfigDict(extra="forbid")
    page: str = Field(max_length=40)


class Placement(BaseModel):
    model_config = ConfigDict(extra="forbid")
    slot: StrictInt = Field(ge=0, le=11)
    ornament: Literal["ornament-0", "ornament-1", "ornament-2", "ornament-3", "ornament-4", "ornament-5", "ornament-6", "ornament-7", "ornament-8", "ornament-9", "ornament-10", "topper"]


class TreeBody(BaseModel):
    model_config = ConfigDict(extra="forbid")
    placements: list[Placement] = Field(max_length=12)


def _state(row: Row | None) -> dict:
    visited = set(json.loads(row["visited_pages"])) if row else set()
    unlocked = [o for o in ORNAMENTS if o["page"] in visited]
    if all(page in visited for page in PAGES):
        unlocked.append(TOPPER)
    return {
        "pages": [{"path": path, "label": label, "visited": path in visited} for path, label in PAGES.items()],
        "unlocked": unlocked,
        "placements": json.loads(row["tree_config"]) if row else [],
    }


def get_winter_state(user_id: int) -> dict:
    with connect() as conn:
        return _state(conn.execute("SELECT * FROM user_winter WHERE user_id=?", (user_id,)).fetchone())


def record_visit(user_id: int, page: str) -> dict:
    if page not in PAGES:
        raise ValueError("Эта страница не входит в зимний маршрут")
    with connect() as conn:
        # Serialize read/modify/write so visits from two tabs are both retained.
        conn.execute("BEGIN IMMEDIATE")
        conn.execute("INSERT OR IGNORE INTO user_winter(user_id) VALUES (?)", (user_id,))
        row = conn.execute("SELECT visited_pages FROM user_winter WHERE user_id=?", (user_id,)).fetchone()
        visited = set(json.loads(row["visited_pages"])) | {page}
        conn.execute("UPDATE user_winter SET visited_pages=? WHERE user_id=?", (json.dumps(sorted(visited)), user_id))
        conn.commit()
    return get_winter_state(user_id)


def save_tree(user_id: int, body: TreeBody) -> dict:
    with connect() as conn:
        conn.execute("BEGIN IMMEDIATE")
        state = _state(conn.execute("SELECT * FROM user_winter WHERE user_id=?", (user_id,)).fetchone())
        unlocked = {o["id"] for o in state["unlocked"]}
        slots, ornaments = set(), set()
        for p in body.placements:
            if p.ornament not in unlocked:
                raise PermissionError("Сначала откройте страницу, чтобы получить это украшение")
            if p.slot in slots or p.ornament in ornaments:
                raise ValueError("Каждому украшению нужно отдельное место")
            if (p.slot == 0) != (p.ornament == "topper"):
                raise ValueError("Место на верхушке предназначено для звезды за все страницы")
            slots.add(p.slot)
            ornaments.add(p.ornament)
        conn.execute("INSERT OR IGNORE INTO user_winter(user_id) VALUES (?)", (user_id,))
        conn.execute("UPDATE user_winter SET tree_config=? WHERE user_id=?", (json.dumps([p.model_dump() for p in body.placements]), user_id))
        conn.commit()
    return get_winter_state(user_id)
