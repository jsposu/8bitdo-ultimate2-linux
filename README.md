# 8BitDo Ultimate 2 — Linux

**English** · [Español](#español)

Configure the 8BitDo Ultimate 2 on Linux without the official software, straight from the browser:

**<https://jsposu.github.io/8bitdo-ultimate2-linux/>**

- Button remapping (incl. L4/R4 and PL/PR), sticks, triggers, rumble, gyro, LED rings and macros
- 3 custom profiles and backups; nothing is written until you review the list of changes
- Live drawing of the controller: buttons, triggers, sticks and the LED rings
- English, Spanish and Brazilian Portuguese · dark and light themes · demo mode without a controller

## Use

Chrome, Chromium or Edge on the desktop (they have WebHID). Linux needs the udev rule once:

```bash
echo 'KERNEL=="hidraw*", ATTRS{idVendor}=="2dc8", TAG+="uaccess"' | sudo tee /etc/udev/rules.d/70-8bitdo-u2.rules
```

```bash
sudo udevadm control --reload
```

Unplug and replug the controller, open the page, click **Connect controller** and pick the 8BitDo.

What the browser cannot do: L4/R4, PL/PR and ★ do not light up in the drawing in XInput mode (the controller does not
report them to the browser); macros work in XInput mode only; the Ultimate Bluetooth and the Ultimate 2.4G cannot be
switched to config mode from a browser, so use `u2ctl` for them. Firmware updates: 8BitDo's own tool,
<https://web.8bitdo.com/>.

## Self-host

It is a static site: build it and serve `web/dist/` from any web server.

```bash
git clone https://github.com/jsposu/8bitdo-ultimate2-linux.git && cd 8bitdo-ultimate2-linux/web && npm ci && npm run build
```

```bash
npm run preview             # try it on http://localhost:4176/8bitdo-ultimate2-linux/, or copy dist/ to your server
```

WebHID needs HTTPS (or `localhost`). The build expects the path `/8bitdo-ultimate2-linux/`: change `base` in
`web/vite.config.ts` to serve it somewhere else.

## Command line (`u2ctl`)

Also works with the 1st-gen Ultimate Bluetooth and the Ultimate 2.4G. Python 3.8+, nothing else:

```bash
sudo install -m644 udev/70-8bitdo-u2.rules /etc/udev/rules.d/ && sudo udevadm control --reload
```

```bash
pip install .
```

```bash
u2ctl backup orig.bin       # back up your configuration first; u2ctl --help lists every command
```

---

## Español

Configura el 8BitDo Ultimate 2 en Linux sin el software oficial, directo desde el navegador:

**<https://jsposu.github.io/8bitdo-ultimate2-linux/>**

- Reasignación de botones (incluidos L4/R4 y PL/PR), sticks, gatillos, vibración, giroscopio, anillos LED y macros
- 3 perfiles personalizados y copias de seguridad; no se graba nada hasta que revisas la lista de cambios
- Dibujo del control en vivo: botones, gatillos, sticks y anillos LED
- Español, inglés y portugués de Brasil · temas oscuro y claro · modo demo sin control

## Uso

Chrome, Chromium o Edge de escritorio (tienen WebHID). En Linux hace falta la regla udev una vez:

```bash
echo 'KERNEL=="hidraw*", ATTRS{idVendor}=="2dc8", TAG+="uaccess"' | sudo tee /etc/udev/rules.d/70-8bitdo-u2.rules
```

```bash
sudo udevadm control --reload
```

Desconecta y vuelve a conectar el control, abre la página, haz clic en **Conectar control** y elige el 8BitDo.

Lo que el navegador no puede hacer: L4/R4, PL/PR y ★ no se iluminan en el dibujo en modo XInput (el control no se
los avisa al navegador); las macros solo funcionan en modo XInput; el Ultimate Bluetooth y el Ultimate 2.4G no se
pueden pasar a modo configuración desde un navegador, así que para ellos usa `u2ctl`. Para actualizar el firmware:
la herramienta oficial de 8BitDo, <https://web.8bitdo.com/>.

## Alojarla tú mismo

Es un sitio estático: compílalo y sirve `web/dist/` con cualquier servidor web.

```bash
git clone https://github.com/jsposu/8bitdo-ultimate2-linux.git && cd 8bitdo-ultimate2-linux/web && npm ci && npm run build
```

```bash
npm run preview             # pruébala en http://localhost:4176/8bitdo-ultimate2-linux/, o copia dist/ a tu servidor
```

WebHID necesita HTTPS (o `localhost`). La compilación espera la ruta `/8bitdo-ultimate2-linux/`: cambia `base` en
`web/vite.config.ts` para servirla en otra.

## Línea de comandos (`u2ctl`)

También funciona con el Ultimate Bluetooth de 1.ª generación y el Ultimate 2.4G. Python 3.8+, nada más:

```bash
sudo install -m644 udev/70-8bitdo-u2.rules /etc/udev/rules.d/ && sudo udevadm control --reload
```

```bash
pip install .
```

```bash
u2ctl backup orig.bin       # primero haz una copia; u2ctl --help muestra todos los comandos
```

---

Not affiliated with 8BitDo · No afiliado a 8BitDo. Technical docs / Documentación técnica: [docs/](docs/).

Fork of / Fork de [MiguelSanzBr/8bitdo-ultimate2-linux](https://github.com/MiguelSanzBr/8bitdo-ultimate2-linux).
License / Licencia: [GPL-3.0-or-later](LICENSE). The original code is MIT / El código original es MIT:
[LICENSE-MIT-upstream](LICENSE-MIT-upstream).
