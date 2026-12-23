# Architecture

```
src/ultimate2/
├── protocol.py     constants, CRC-16, request/answer frames (pure functions)
├── discovery.py    sysfs scan: config hidraw node + joystick node of the same USB device; Ultimate Bluetooth in XInput
├── device.py       Device: open/close, read/write/commit the record and macro steps, theme, slot, info, edition;
│                   Ultimate Bluetooth: rumble knock into config mode, live state, leave
├── models.py       one Model per controller: every difference (record size, commit key, frames, LEDs, gyro...)
├── config.py       record <-> nested dict (FIELDS / FIELDS_BT tables, picked by size), encode only what changed, defaults
├── macros.py       Ultimate 2 macro steps <-> JSON: which macros a record declares, checks before writing
└── cli.py          u2ctl (argparse)
```

## Layers

1. **protocol** knows bytes on the wire and nothing else.
2. **discovery** and **device** do the I/O. `Device` looks up `discovery.find_devices()` at call time, so tests can
   swap it.
3. **config** is pure data transformation. `decode()` uses the declarative `FIELDS` table of
   `(path, offset, kind)`. `encode()` writes only the fields whose decoded value changed, so unknown or
   untouched bytes survive exactly.
4. **cli** is the front end. It does not know about frames or offsets.

The configurator with a screen is the web version in `web/` (React + WebHID, see `web/README.md`): it ports
`protocol`, `config` and `macros` to TypeScript and runs on GitHub Pages.

## Testing

`tests/fake_device.py` emulates the firmware over a `SOCK_SEQPACKET` socketpair, which keeps the 64-byte report
boundaries and works with `select`. `FakeController.install(monkeypatch)` makes `Device()` find and open it. Coverage is enforced at 100% lines and
branches (`.coveragerc`).
