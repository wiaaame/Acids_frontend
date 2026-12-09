import { readFile } from "fs/promises";
import { resolve } from "path";

import { generateApi } from "swagger-typescript-api";

// Кодогенерация клиента API из Swagger/OpenAPI нашего веб-сервиса.
// Запуск: npm run generate-api
// Адрес схемы можно переопределить переменной API_SCHEMA_URL,
// а локальный файл swagger.json — переменной API_SCHEMA_FILE.
const schemaFile = process.env.API_SCHEMA_FILE;
const spec = schemaFile
  ? JSON.parse(await readFile(resolve(schemaFile), "utf8"))
  : undefined;

await generateApi({
  name: "Api.ts",
  output: resolve(process.cwd(), "./src/api"),
  ...(spec
    ? { spec }
    : {
        url:
          process.env.API_SCHEMA_URL ??
          "http://localhost:8000/swagger/doc.json",
      }),
  httpClientType: "axios",
  generateClient: true,
  generateRouteTypes: false,
  modular: false,
});

console.log("Клиент API сгенерирован: src/api/Api.ts");
