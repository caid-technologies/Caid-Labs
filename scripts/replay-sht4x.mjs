// Optional, offline engineering case. See docs/hardware-team-audit.md for the
// two exact upstream versions. No downloads, application data or device I/O.
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const versions = [
  {
    commit: "546b3026caf76597197239919a8f861fa9810100",
    sha256: "0e867b8bd22d8ae8febe04fda120c4616cc3ebe0dfe39e7b01dad434df675347",
  },
  {
    commit: "04434ca2198ffbe74a6e9b3825ab00bf8af9e56f",
    sha256: "5513a6f08910c9f40ed79834dd9645e275448ee87cab1d0bcaa6309b6cc64bab",
  },
];
const files = process.argv.slice(2);
if (files.length !== versions.length)
  throw new Error(
    "Pass the earlier and corrected Adafruit_SHT4x.cpp paths, in order.",
  );

// Only lines 244–261 are used, after checking both full file digests.
// The test doubles have distinct symbolic event types. Their numeric values
// and layout are local. This never tests an Arduino ABI, sensor or I²C bus.
const functions = versions.map(({ sha256, commit }, i) => {
  const bytes = readFileSync(files[i]);
  assert.equal(
    createHash("sha256").update(bytes).digest("hex"),
    sha256,
    "Unexpected source for " + commit,
  );
  return bytes.toString("utf8").split("\n").slice(243, 261).join("\n");
});
const declarations = `
#include <cstdint>
#include <cstdio>
#include <cstring>
enum { SENSOR_TYPE_AMBIENT_TEMPERATURE = 1, SENSOR_TYPE_RELATIVE_HUMIDITY = 2 };
struct sensors_event_t {
  int version, sensor_id, type;
  uint32_t timestamp;
  float temperature, relative_humidity;
};
struct Adafruit_SHT4x {
  int _sensorid_temp = 14, _sensorid_humidity = 25;
  float _temperature = 21.5f, _humidity = 47.25f;
  void fillTempEvent(sensors_event_t *, uint32_t);
  void fillHumidityEvent(sensors_event_t *, uint32_t);
};
`;
const test = `
int main() {
  Adafruit_SHT4x driver;
  sensors_event_t temp{}, rh{};
  driver.fillTempEvent(&temp, 1234);
  driver.fillHumidityEvent(&rh, 1234);
  if (temp.temperature != driver._temperature || rh.relative_humidity != driver._humidity ||
      temp.sensor_id != driver._sensorid_temp || rh.sensor_id != driver._sensorid_humidity ||
      temp.timestamp != 1234 || rh.timestamp != 1234) return 1;
  const bool temperature = temp.type == SENSOR_TYPE_AMBIENT_TEMPERATURE;
  const bool humidity = rh.type == SENSOR_TYPE_RELATIVE_HUMIDITY;
  std::printf("2,%s,%s,%d", temperature ? "match" : "wrong",
              humidity ? "match" : "wrong", !temperature + !humidity);
}
`;

const folder = mkdtempSync(join(tmpdir(), "caid-event-replay-"));
try {
  const executable = join(folder, "events");
  const records = functions.map((body, i) => {
    execFileSync(
      "c++",
      [
        "-std=c++17",
        "-Wall",
        "-Wextra",
        "-Werror",
        "-x",
        "c++",
        "-",
        "-o",
        executable,
      ],
      {
        input: [declarations, body, test].join("\n"),
        timeout: 30000,
      },
    );
    const results = execFileSync(executable, [], {
      encoding: "utf8",
      timeout: 5000,
    });
    return ["host_simulation", versions[i].commit, results].join(",");
  });
  console.log(
    "method,driver_commit,events_checked,temperature_tag,humidity_tag,event_type_errors",
  );
  console.log(records.join("\n"));
} finally {
  rmSync(folder, { recursive: true, force: true });
}
