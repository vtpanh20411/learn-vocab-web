# Import format

Vocabulary imports use the same record shape as `src/data/hsk1.json`. Each
record describes one item and the deck it belongs to. The deck must already
exist; `deck` is its slug, such as `hsk-1`. The item's language is determined
by that deck, so records do not include a separate `language` field.

## Fields

Each record contains:

| Field | Description |
| --- | --- |
| `deck` | Existing deck slug to add the item to |
| `term` | Vocabulary item |
| `pronunciation` | Pronunciation; use an empty string if none |
| `meaning` | Meaning or translation |
| `meaning_lang` | Language code of the meaning, such as `vi` |

For example, the HSK 1 data uses the `hsk-1` deck and Vietnamese meanings
(`meaning_lang: "vi"`).

## JSON

Use an array of records:

```json
[
  {
    "deck": "hsk-1",
    "term": "爱",
    "pronunciation": "ài",
    "meaning": "yêu",
    "meaning_lang": "vi"
  }
]
```

## CSV

Use one row per item, with the same field names:

```csv
deck,term,pronunciation,meaning,meaning_lang
hsk-1,爱,ài,yêu,vi
```
