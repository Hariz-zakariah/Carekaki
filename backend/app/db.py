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


def reset_db() -> None:
    from . import models  # noqa: F401

    SQLModel.metadata.drop_all(get_engine())
    SQLModel.metadata.create_all(get_engine())
    from .services import hospital_mock

    hospital_mock.reset()  # mock bills, refills and queue numbers start fresh too


def get_session():
    with Session(get_engine()) as session:
        yield session
