# 8BitDo Ultimate 2 — Linux

**English** · [Español](#español)

Configure the 8BitDo Ultimate 2 on Linux without the official software. Includes a GUI (`u2gui`) and a
command-line tool (`u2ctl`).

![u2gui](docs/screenshots/home.png)

- Button remapping (incl. L4/R4 and PL/PR), sticks, triggers, rumble, gyro, LEDs and macros
- 3 custom profiles, backup and restore
- English, Spanish and Brazilian Portuguese interface
- Dark and light themes
- Live view of the controller: buttons you press, triggers, sticks and the LED rings (3D in the app, realistic 2D on the web)

Also works with the 1st-gen Ultimate Bluetooth and the Ultimate 2.4G.

## Install

```bash
git clone https://github.com/jsposu/8bitdo-ultimate2-linux.git && cd 8bitdo-ultimate2-linux
sudo install -m644 udev/70-8bitdo-u2.rules /etc/udev/rules.d/ && sudo udevadm control --reload && sudo udevadm trigger --action=add --subsystem-match=hidraw
pip install .
```

You need Python 3.8+ and Tk (`sudo pacman -S tk` on Arch, `sudo apt install python3-tk` on Debian/Ubuntu).
Unplug and replug the controller after installing the udev rule.

## Use

```bash
u2gui                  # graphical interface
u2ctl backup orig.bin  # back up your configuration first
u2ctl --help           # every command
```

Language and theme are in the footer of the window and on the **Profile** page. The **2D / 3D** switch sits next to
the controller on the home and LEDs pages: drag the 3D controller to turn it, double-click to reset.

## Web version

No install needed, in Chrome/Chromium (Ultimate 2 only, fewer features), in English, Spanish or Portuguese:
<https://jsposu.github.io/8bitdo-ultimate2-linux/> · `u2gui web` opens it.

---

## Español

Configura el 8BitDo Ultimate 2 en Linux sin el software oficial. Incluye una interfaz gráfica (`u2gui`) y una
herramienta de línea de comandos (`u2ctl`).

- Reasignación de botones (incluidos L4/R4 y PL/PR), sticks, gatillos, vibración, giroscopio, LEDs y macros
- 3 perfiles personalizados, copia de seguridad y restauración
- Interfaz en español, inglés y portugués de Brasil
- Temas oscuro y claro
- Vista en vivo del control: botones que presionas, gatillos, sticks y anillos LED (3D en la app, 2D realista en la web)

También funciona con el Ultimate Bluetooth de 1.ª generación y el Ultimate 2.4G.

## Instalación

```bash
git clone https://github.com/jsposu/8bitdo-ultimate2-linux.git && cd 8bitdo-ultimate2-linux
sudo install -m644 udev/70-8bitdo-u2.rules /etc/udev/rules.d/ && sudo udevadm control --reload && sudo udevadm trigger --action=add --subsystem-match=hidraw
pip install .
```

Necesitas Python 3.8+ y Tk (`sudo pacman -S tk` en Arch, `sudo apt install python3-tk` en Debian/Ubuntu).
Desconecta y vuelve a conectar el control después de instalar la regla udev.

## Uso

```bash
u2gui                  # interfaz gráfica
u2ctl backup orig.bin  # primero haz una copia de tu configuración
u2ctl --help           # todos los comandos
```

El idioma y el tema están en la parte de abajo de la ventana y en la página **Perfil**. El selector **2D / 3D**
está junto al control en las páginas de inicio y de LEDs: arrastra el control 3D para girarlo y haz doble clic para
volver a la vista inicial.

## Versión web

Sin instalar nada, en Chrome/Chromium (solo Ultimate 2, con menos funciones), en español, inglés o portugués:
<https://jsposu.github.io/8bitdo-ultimate2-linux/> · `u2gui web` la abre.

---

Not affiliated with 8BitDo · No afiliado a 8BitDo. Technical docs / Documentación técnica: [docs/](docs/).

Fork of / Fork de [MiguelSanzBr/8bitdo-ultimate2-linux](https://github.com/MiguelSanzBr/8bitdo-ultimate2-linux).
License / Licencia: [GPL-3.0-or-later](LICENSE). The original code is MIT / El código original es MIT:
[LICENSE-MIT-upstream](LICENSE-MIT-upstream).
