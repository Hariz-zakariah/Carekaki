from sqlmodel import Session, SQLModel, create_engine

from .config import get_settings

_engine = None


def get_engine():
    global _engine
    if _engine is None:
        url = get_settings().database_url
        connect_args = {"check_same_thread": False} if url.startswith("sqlite") else {}
        _engine = create_engine(url, connect_args=connect_args)
    return _engine


def init_db() -> None:
    from . import models  # noqa: F401  (registers the tables)

    SQLModel.metadata.create_all(get_engine())
    _add_missing_columns()


def _add_missing_columns() -> None:
    """create_all never changes an existing table. Add new nullable/defaulted columns to an old
    SQLite file, so a teammate's database keeps working after they pull a model change."""
    engine = get_engine()
    if engine.dialect.name != "sqlite":
        return
    with engine.begin() as conn:
        for table in SQLModel.metadata.sorted_tables:
            existing = {row[1] for row in conn.exec_driver_sql(f'PRAGMA table_info("{table.name}")')}
            if not existing:
                continue
            for column in table.columns:
                if column.name in existing:
                    continue
                sql = f'ALTER TABLE "{table.name}" ADD COLUMN "{column.name}" {column.type.compile(engine.dialect)}'
                default = column.default.arg if column.default is not None and column.default.is_scalar else None
                if isinstance(default, (int, float)) and not isinstance(default, bool):
                    sql += f" DEFAULT {default}"
                elif isinstance(default, str):
                    sql += " DEFAULT '" + default.replace("'", "''") + "'"
                conn.exec_driver_sql(sql)


def reset_db() -> None:
    from . import models  # noqa: F401

    SQLModel.metadata.drop_all(get_engine())
    SQLModel.metadata.create_all(get_engine())
    from .services import hospital_mock

    hospital_mock.reset()  # mock bills, refills and queue numbers start fresh too


def get_session():
    with Session(get_engine()) as session:
        yield session
