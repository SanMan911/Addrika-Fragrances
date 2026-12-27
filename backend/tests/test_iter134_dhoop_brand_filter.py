# Iter134: dhoop range clean-up (sticks only), coming-soon jars, Belpatra New, cart guard
import os
import uuid
import pytest
import requests

BASE_URL = (os.environ.get('REACT_APP_BACKEND_URL') or os.environ['NEXT_PUBLIC_BACKEND_URL']).rstrip('/')
COMING = ['classic-chandan-dhoop', 'kesar-kasturi-dhoop', 'flora-fragrance-dhoop']


@pytest.fixture(scope="module")
def products():
    r = requests.get(f"{BASE_URL}/api/products", timeout=30)
    assert r.status_code == 200
    return {p['id']: p for p in r.json()}


# Catalogue shape
def test_product_count(products):
    assert len(products) == 12


def test_coming_soon_skus(products):
    for pid in COMING:
        p = products[pid]
        assert p['comingSoon'] is True
        assert p['sizes'] == []
        assert p['category'] == 'dhoop'
        assert not p.get('image')


def test_belpatra_new(products):
    p = products['bilvapatra-fragrance']
    assert p['name'] == 'Blissful Belpatra'
    assert p.get('isNew') is True
    assert p['category'] == 'dhoop'
    assert p['comingSoon'] is False


def test_meharishi(products):
    p = products['mystical-meharishi']
    assert p['tagline'] == 'Premium Dhoop Sticks'
    inc = p['sizes'][0].get('includes') or p.get('includes')
    assert any('Dhoop Stand' in i for i in inc)
    assert any('Matchbox' in i for i in inc)


def test_no_banned_words(products):
    blob = str(list(products.values())).lower()
    assert 'bambooless' not in blob
    assert 'dhoop cone' not in blob


def test_dhoop_and_addrika_split(products):
    dhoop = sorted(p['id'] for p in products.values() if p['category'] == 'dhoop')
    assert len(dhoop) == 5
    addrika = [p for p in products.values() if p['category'] in ('agarbatti', 'bakhoor')]
    assert len(addrika) == 7


# Cart guard
def test_cart_add_normal_and_coming_soon():
    sid = f"TEST_iter134_{uuid.uuid4().hex[:8]}"
    r = requests.post(f"{BASE_URL}/api/cart/{sid}/add",
                      json={"productId": "kesar-chandan", "size": "50g", "quantity": 1, "name": "x", "image": "", "mrp": 110, "price": 110}, timeout=30)
    assert r.status_code == 200, r.text
    assert any(i['productId'] == 'kesar-chandan' for i in r.json()['items'])
    r2 = requests.post(f"{BASE_URL}/api/cart/{sid}/add",
                       json={"productId": "classic-chandan-dhoop", "size": "50g", "quantity": 1, "name": "x", "image": "", "mrp": 110, "price": 110}, timeout=30)
    assert r2.status_code == 400
    assert 'coming soon' in r2.json()['detail'].lower()
    r3 = requests.post(f"{BASE_URL}/api/cart/{sid}/add",
                       json={"productId": "bilvapatra-fragrance", "size": "50g", "quantity": 1, "name": "x", "image": "", "mrp": 110, "price": 110}, timeout=30)
    assert r3.status_code == 200
    requests.delete(f"{BASE_URL}/api/cart/{sid}", timeout=30)
