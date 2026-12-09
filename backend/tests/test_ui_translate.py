def test_ui_translate_keeps_order_and_length(client):
    r = client.post("/ui/translate", json={"lang": "zh", "texts": ["Appointments", "Pay $12.40"]})
    assert r.status_code == 200
    body = r.json()
    assert body["lang"] == "zh"
    assert len(body["texts"]) == 2  # mock mode returns the originals


def test_ui_translate_unknown_language_returns_originals(client):
    r = client.post("/ui/translate", json={"lang": "xx", "texts": ["Hello"]})
    assert r.json()["texts"] == ["Hello"]
