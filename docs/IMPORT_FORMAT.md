# Import format

Imports support CSV and JSON records. Each record describes one vocabulary item; `language` is `zh` or `en`, and `meta` contains optional language-specific fields. The initial Chinese deck uses Vietnamese meanings (`meaning_lang: "vi"`).

## CSV

Use one row per item. Required columns are `language`, `term`, `pronounce`, `meaning`, and `meaning_lang`; `meta` is optional and contains a JSON object.

```csv
language,term,pronounce,meaning,meaning_lang,meta
zh,你好,nǐ hǎo,xin chào,vi,"{""level"":1}"
en,hello,,xin chào,vi,"{""partOfSpeech"":""interjection""}"
```

An empty `pronounce` is acceptable when the language does not use a pronounce field. Use `{}` or leave `meta` empty when there is no extra metadata.

## JSON

Use an array of records with the same fields:

```json
[
  {
    "language": "zh",
    "term": "你好",
    "pronounce": "nǐ hǎo",
    "meaning": "xin chào",
    "meaning_lang": "vi",
    "meta": { "level": 1 }
  }
]
```

`meta` must be a JSON object. Deck selection/creation is separate from the item record; imported items are added to a deck for their `language`.
