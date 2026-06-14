# Postman API tests

## Тестируемые эндпойнты
- GET /history
- GET /online/point?method=iqr
- GET /online/point?method=zscore
- GET /online/point?method=threshold
- GET /online/point?method=unknown
- POST /upload
- GET /data/{{uploadId}}

## Сценарии
- Успешное открывание истории
- Успешная работа онлайн режима для разных методов
- Возврат к iqr для неизвестного метода
- Успешная загрузка CSV без аномалий
- Успешная загрузка CSV с аномалиями
- Ошибка при загрузке неверного CSV-файл с одним столбцом
- Ошибка при загрузке пустого CSV
- Ошибка при загрузке файла CSV с отрицательными значениями
- Ошибка при загрузке файла, отличного от CSV (напрмиер, .тхт)
- Получение загруженных данных по идентификатору загрузки

## Важно!
- Base URL used: http://127.0.0.1:5000
- For POST /upload, file must be sent via Body -> form-data
- Field names:
  - file
  - method
