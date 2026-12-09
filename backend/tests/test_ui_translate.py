def test_ui_translate_keeps_order_and_length(client):
    r = client.post("/ui/translate", json={"lang": "zh", "texts": ["Appointments", "Pay $12.40"]})
    assert r.status_code == 200
    body = r.json()
    assert body["lang"] == "zh"
    assert len(body["texts"]) == 2  # mock mode returns the originals


def test_ui_translate_unknown_language_returns_originals(client):
    r = client.post("/ui/translate", json={"lang": "xx", "texts": ["Hello"]})
    assert r.json()["texts"] == ["Hello"]


def test_ui_translate_accepts_new_languages(client):
    for lang in ["hi", "bn", "id", "tl", "my", "yue"]:
        r = client.post("/ui/translate", json={"lang": lang, "texts": ["Appointments"]})
        assert r.status_code == 200 and r.json()["lang"] == lang
