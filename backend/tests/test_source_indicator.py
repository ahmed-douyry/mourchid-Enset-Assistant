from app.mcp.tools import check_official_source


def test_official_source_indicator_checks_actual_https_hostname():
    assert check_official_source("https://justice.gov.ma/")["official"] is True
    assert check_official_source("https://a.justice.gov.ma/")["official"] is True
    for url in (
        "https://justice.gov.ma.attacker.example/",
        "https://justice.gov.ma@attacker.example/",
        "https://attacker.example/?next=justice.gov.ma",
        "http://justice.gov.ma/",
    ):
        assert check_official_source(url)["official"] is False
