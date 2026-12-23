"""Spanish for ``u2ctl``: same keys and patterns as :mod:`ultimate2.mensagens` (Brazilian Portuguese)."""
EXACT = {
    # parser
    "Configure the 8BitDo Ultimate 2 Wireless (and the 1st-gen Ultimate Bluetooth, on a USB cable, and the Ultimate "
    "2.4G) on Linux.":
        "Configura el 8BitDo Ultimate 2 Wireless (y el Ultimate Bluetooth de 1.ª generación, por cable USB, y el "
        "Ultimate 2.4G) en Linux.",
    "hidraw node (default: auto-detect)": "nodo hidraw (predeterminado: detección automática)",
    "list detected devices": "lista los controles detectados",
    "firmware version and active slot": "versión del firmware y perfil activo",
    "read config as JSON": "lee la configuración en JSON",
    "read the macros and their steps as JSON (Ultimate 2)": "lee las macros y sus pasos en JSON (Ultimate 2)",
    "write the macros of a JSON file, as macros reads them (Ultimate 2)":
        "guarda las macros de un archivo JSON, en el formato que lee macros (Ultimate 2)",
    "write edited JSON back": "guarda de vuelta un JSON editado",
    "turn slot 0-2 into a custom profile with app defaults":
        "crea en la ranura 0-2 un perfil con los valores predeterminados de la app",
    "show or set the active LED theme": "muestra o cambia el tema de LED activo",
    "battery of the controller over Bluetooth (Ultimate 2.4G)": "batería del control por Bluetooth (Ultimate 2.4G)",
    "keep Ultimate 2.4G pads on X read so they stay connected (systemd user service)":
        "mantiene leído el Ultimate 2.4G en modo X para que no se apague (servicio de usuario de systemd)",
    "save raw config record": "guarda la configuración en bruto en un archivo",
    "write raw config record": "guarda en el control una configuración en bruto",
    # argparse's own words
    "usage: ": "uso: ",
    "positional arguments": "argumentos",
    "options": "opciones",
    "show this help message and exit": "muestra esta ayuda y sale",
    "the following arguments are required: %s": "faltan los argumentos: %s",
    "%(prog)s: error: %(message)s\n": "%(prog)s: error: %(message)s\n",
    "invalid choice: %(value)r (choose from %(choices)s)": "opción no válida: %(value)r (elige entre %(choices)s)",
    "unrecognized arguments: %s": "argumentos no reconocidos: %s",
    # messages
    "Ultimate 2.4G over Bluetooth: no configuration channel there (use the cable or the receiver)":
        "Ultimate 2.4G por Bluetooth: por ahí no se puede configurar (usa el cable o el receptor)",
    "no 8BitDo controller reporting its battery: it is only known over Bluetooth (the 2.4G receiver does not report "
    "it)":
        "ningún control 8BitDo informa su batería: solo se conoce por Bluetooth (el receptor 2.4G no la informa)",
    "warning: the controller is also connected over Bluetooth, which uses the D-mode configuration: changes made "
    "here (X mode) do not apply there":
        "atención: el control también está conectado por Bluetooth, que usa la configuración del modo D: lo que "
        "cambies aquí (modo X) no se aplica ahí",
    "no answer from controller": "el control no respondió",
    "changed:": "cambiado:",
    "(nothing)": "(nada)",
    "saved and verified": "guardado y verificado",
    "verify failed: controller config differs from what was written":
        "la verificación falló: la configuración del control difiere de lo que se guardó",
    "this controller has no LED themes": "este control no tiene temas de LED",
    "this controller keeps its macros in the config record: see u2ctl dump":
        "este control guarda las macros en su propia configuración: mira u2ctl dump",
    "macros only work in XInput mode for now: switch the controller to XInput":
        "por ahora las macros solo funcionan en modo XInput: cambia el control a XInput",
    "verify failed: controller config differs from the backup":
        "la verificación falló: la configuración del control difiere de la copia",
    "restored": "restaurado",
    # device errors
    "the Ultimate 2.4G did not switch to config mode (is the controller on and connected?)":
        "el Ultimate 2.4G no entró en modo de configuración (¿el control está encendido y conectado?)",
    "the Ultimate Bluetooth did not switch to config mode (if it turned off, press Home and try again)":
        "el Ultimate Bluetooth no entró en modo de configuración (si se apagó, pulsa Home e inténtalo de nuevo)",
    "the Ultimate 2.4G is connected over Bluetooth, which has no configuration channel: connect it with the USB "
    "cable or the 2.4G receiver":
        "el Ultimate 2.4G está conectado por Bluetooth, que no permite configurar: conéctalo con el cable USB o el "
        "receptor 2.4G",
    "no 8BitDo config interface found (is the controller plugged in / paired?)":
        "no se encontró ningún control 8BitDo configurable (¿está conectado o emparejado?)",
    "controller did not confirm the save": "el control no confirmó el guardado",
    "controller did not confirm erasing the macro": "el control no confirmó que borró la macro",
    "controller did not confirm the LED theme": "el control no confirmó el tema de LED",
}

STATUS = {"discharging": "descargando", "charging": "cargando", "full": "cargada",
          "not charging": "sin cargar", "unknown": "desconocido"}

# same order and regular expressions as mensagens.PATTERNS
TEXTS = [
    "{0}  Ultimate 2 Wireless (control DInput)",
    "batería     {0}% ({1:status})",
    "{0}: {1}% ({2:status})",
    "{0}  (pasa a modo de configuración al usarse)",
    "dispositivo {0}",
    "pid         {0}",
    "modo/perfil {0}",
    "control     firmware {0}, batería {1}%, color {2}",
    "desconocido ({0})",
    "{0} bytes guardados en {1}",
    "{0}: se esperaban {1} bytes, pero tiene {2}",
    "no se pudo pasar el {0} a modo de configuración por {1} ({2}): instala la regla udev/70-8bitdo-u2.rules "
    "(mira el README) y vuelve a conectarlo",
    "no se pudo pasar el {0} a modo de configuración por {1} ({2})",
    "sin permiso en {0}: instala la regla udev/70-8bitdo-u2.rules (mira el README)",
    "  perfil {0} macro {1}: {2} pasos",
    "la verificación falló: los pasos del perfil {0} macro {1} difieren de lo que se guardó",
    "la lectura falló en la posición {0}",
    "el guardado falló en la posición {0}",
]
