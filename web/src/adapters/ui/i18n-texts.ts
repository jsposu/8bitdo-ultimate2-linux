// português (chave) -> [inglês, espanhol]. O teste do i18n confere q cada t()/msg() da tela tá aqui e vice-versa.
type Row = readonly [en: string, es: string]

export const UI: Readonly<Record<string, Row>> = {
  // tela inicial
  'nada pra instalar': ['nothing to install', 'nada que instalar'],
  'no navegador': ['in your browser', 'en el navegador'],
  'Remapeia botões, ajusta analógicos, gatilhos e LEDs do controle direto no Chrome ou Edge. Toda edição fica na tela até você revisar a lista de mudanças e confirmar.': [
    'Remap buttons and tune the sticks, triggers and LEDs of your controller right in Chrome or Edge. Every edit stays on screen until you review the list of changes and confirm.',
    'Reasigna botones y ajusta los sticks, gatillos y LEDs del control directo en Chrome o Edge. Cada cambio se queda en pantalla hasta que revises la lista de cambios y confirmes.',
  ],
  'Seu navegador não tem WebHID. Use Chrome ou Edge no desktop pra falar com o controle, ou abra o modo demo.': [
    'Your browser has no WebHID. Use Chrome or Edge on a computer to talk to the controller, or open the demo mode.',
    'Tu navegador no tiene WebHID. Usa Chrome o Edge en una computadora para hablar con el control, o abre el modo demo.',
  ],
  'Conectar controle': ['Connect controller', 'Conectar control'],
  'Abrir modo demo': ['Open demo mode', 'Abrir modo demo'],
  'Linux: o Chrome precisa da regra udev': ['Linux: Chrome needs the udev rule', 'Linux: Chrome necesita la regla udev'],
  'Sem ela o Chrome não consegue abrir o hidraw do controle. É a mesma regra do 8bitdo-ultimate2-linux:': [
    'Without it Chrome cannot open the controller’s hidraw device. It is the same rule as in 8bitdo-ultimate2-linux:',
    'Sin ella Chrome no puede abrir el hidraw del control. Es la misma regla de 8bitdo-ultimate2-linux:',
  ],
  'Salve em': ['Save it to', 'Guárdala en'],
  ', rode': [', run', ', ejecuta'],
  'e reconecte o controle.': ['and reconnect the controller.', 'y vuelve a conectar el control.'],

  // status e erros da sessão
  'O controle não respondeu. Mexa um analógico ou aperte um botão e tente de novo; se continuar, desconecte e reconecte o controle.': [
    'The controller did not answer. Move a stick or press a button and try again; if it keeps happening, unplug the controller and plug it back in.',
    'El control no respondió. Mueve un stick o presiona un botón y vuelve a intentarlo; si sigue pasando, desconecta el control y vuelve a conectarlo.',
  ],
  'Conectando e lendo a configuração…': ['Connecting and reading the settings…', 'Conectando y leyendo la configuración…'],
  'Nenhum controle escolhido. Clique em Conectar controle de novo e escolha o 8BitDo na lista.': [
    'No controller picked. Click Connect controller again and pick the 8BitDo in the list.',
    'No elegiste ningún control. Haz clic en Conectar control otra vez y elige el 8BitDo en la lista.',
  ],
  'Configuração lida do controle.': ['Settings read from the controller.', 'Configuración leída del control.'],
  'Relendo do controle…': ['Reading the controller again…', 'Volviendo a leer el control…'],
  'Configuração relida, edições locais descartadas.': ['Settings read again, local edits discarded.', 'Configuración leída de nuevo, cambios locales descartados.'],
  'Gravando, salvando na flash e relendo pra conferir…': ['Writing, saving to flash and reading back to check…', 'Escribiendo, guardando en la flash y releyendo para comprobar…'],
  'Desconectando…': ['Disconnecting…', 'Desconectando…'],
  'Desconectado.': ['Disconnected.', 'Desconectado.'],
  'Edições descartadas.': ['Edits discarded.', 'Cambios descartados.'],
  'Gravado na flash e conferido na releitura.': ['Written to flash and checked on read-back.', 'Guardado en la flash y comprobado al releer.'],

  // moldura da página
  'Pular pro conteúdo': ['Skip to content', 'Saltar al contenido'],
  'Perfis': ['Profiles', 'Perfiles'],
  'Perfil {n}': ['Profile {n}', 'Perfil {n}'],
  'Ativo no controle': ['Active on the controller', 'Activo en el control'],
  'Idioma': ['Language', 'Idioma'],
  'Mudar tema': ['Change theme', 'Cambiar tema'],
  'Mudar tema claro/escuro': ['Switch light/dark theme', 'Cambiar tema claro/oscuro'],
  'Modo demo:': ['Demo mode:', 'Modo demo:'],
  'controle simulado, nada vai pro hardware.': ['simulated controller, nothing goes to the hardware.', 'control simulado, nada llega al hardware.'],
  'Perfil ativo no controle: {name}': ['Active profile on the controller: {name}', 'Perfil activo en el control: {name}'],
  'Desenho do controle': ['Controller drawing', 'Dibujo del control'],
  'Arraste pra girar o controle. Os LEDs mostram o tema e as cores deste perfil.': [
    'Drag to turn the controller. The LEDs show this profile’s theme and colors.',
    'Arrastra para girar el control. Los LEDs muestran el tema y los colores de este perfil.',
  ],
  'Clique numa parte do desenho: ela acende como se fosse o controle.': [
    'Click a part of the drawing: it lights up as if it were the controller.',
    'Haz clic en una parte del dibujo: se ilumina como si fuera el control.',
  ],
  'Aperte os botões do controle: eles acendem aqui.': ['Press the controller’s buttons: they light up here.', 'Presiona los botones del control: se iluminan aquí.'],
  'Controle simulado': ['Simulated controller', 'Control simulado'],
  'Conectado via WebHID': ['Connected via WebHID', 'Conectado por WebHID'],
  'Alterações pendentes': ['Pending changes', 'Cambios pendientes'],
  '{n} alteração': ['{n} change', '{n} cambio'],
  '{n} alterações': ['{n} changes', '{n} cambios'],
  'Corrija o valor pra poder gravar.': ['Fix the value to be able to write.', 'Corrige el valor para poder guardar.'],
  'Só na tela até você confirmar.': ['Only on screen until you confirm.', 'Solo en pantalla hasta que confirmes.'],
  'Descartar': ['Discard', 'Descartar'],
  'Revisar e gravar': ['Review and write', 'Revisar y guardar'],
  'Baixa o registro de 1592 bytes (.bin)': ['Downloads the 1592-byte record (.bin)', 'Descarga el registro de 1592 bytes (.bin)'],
  'Relê do controle e descarta as edições': ['Reads the controller again and discards the edits', 'Vuelve a leer el control y descarta los cambios'],
  'Backup': ['Backup', 'Respaldo'],
  'Reler': ['Reload', 'Releer'],
  'Desconectar': ['Disconnect', 'Desconectar'],

  // revisão
  'Confirmar gravação': ['Confirm write', 'Confirmar guardado'],
  'Isso grava no controle e salva na flash. Depois a página relê tudo pra conferir.': [
    'This writes to the controller and saves to flash. Then the page reads everything back to check.',
    'Esto escribe en el control y lo guarda en la flash. Después la página vuelve a leer todo para comprobarlo.',
  ],
  'Tema de LED': ['LED theme', 'Tema de LED'],
  'Cancelar': ['Cancel', 'Cancelar'],
  'Gravar no controle': ['Write to controller', 'Guardar en el control'],

  // editor
  'Categorias': ['Categories', 'Categorías'],
  'Botões': ['Buttons', 'Botones'],
  'Analógicos': ['Sticks', 'Sticks'],
  'Gatilhos': ['Triggers', 'Gatillos'],
  'LEDs': ['LEDs', 'LEDs'],
  'Perfil': ['Profile', 'Perfil'],
  'Dinâmico': ['Dynamic', 'Dinámico'],
  'Roda': ['Wheel', 'Rueda'],
  'Personalizado': ['Custom', 'Personalizado'],
  'Desligado': ['Off', 'Apagado'],
  'desconhecido': ['unknown', 'desconocido'],
  'Frente': ['Face', 'Frontales'],
  'Ombros e gatilhos': ['Shoulders and triggers', 'Hombros y gatillos'],
  'D-pad': ['D-pad', 'Cruceta'],
  'Centro': ['Center', 'Centro'],
  'Clique dos analógicos': ['Stick clicks', 'Clic de los sticks'],
  'Traseiros': ['Back', 'Traseros'],
  'Esse perfil tá vazio no controle.': ['This profile is empty on the controller.', 'Este perfil está vacío en el control.'],
  'Criar com os padrões do app': ['Create with the app defaults', 'Crear con los valores de la app'],
  '{label} (valor)': ['{label} (value)', '{label} (valor)'],
  'Opções extras em formato desconhecido ({features}), ficam como estão.': [
    'Extra options in an unknown format ({features}), left as they are.',
    'Opciones extra en un formato desconocido ({features}), se quedan como están.',
  ],
  'Analógico esquerdo': ['Left stick', 'Stick izquierdo'],
  'Analógico direito': ['Right stick', 'Stick derecho'],
  'zona morta': ['dead zone', 'zona muerta'],
  'alcance': ['range', 'alcance'],
  'início': ['start', 'inicio'],
  'fim': ['end', 'fin'],
  'Trocar analógicos': ['Swap sticks', 'Intercambiar sticks'],
  'Trocar LS com d-pad': ['Swap LS with d-pad', 'Intercambiar LS con la cruceta'],
  'Trocar gatilhos': ['Swap triggers', 'Intercambiar gatillos'],
  'Vibração nos gatilhos': ['Trigger rumble', 'Vibración en los gatillos'],
  'Inverter {axis}': ['Invert {axis}', 'Invertir {axis}'],
  'Os dois': ['Both', 'Ambos'],
  'Tema de LED (global)': ['LED theme (global)', 'Tema de LED (global)'],
  'Vale pros três perfis. As cores abaixo são do tema Dinâmico.': [
    'Applies to all three profiles. The colors below belong to the Dynamic theme.',
    'Aplica a los tres perfiles. Los colores de abajo son del tema Dinámico.',
  ],
  'Cor do efeito': ['Effect color', 'Color del efecto'],
  'Fundo do efeito': ['Effect background', 'Fondo del efecto'],
  'Nome do perfil': ['Profile name', 'Nombre del perfil'],
  'Até 16 caracteres, aparece no app oficial.': ['Up to 16 characters, shown in the official app.', 'Hasta 16 caracteres, aparece en la app oficial.'],
  'Controle': ['Controller', 'Control'],
  'PID reportado': ['Reported PID', 'PID reportado'],
  'Modo': ['Mode', 'Modo'],
  'Perfil ativo': ['Active profile', 'Perfil activo'],
  'Enquanto a sessão tá aberta a página fica lendo o joystick (getGamepads) pro firmware atender o canal de config.': [
    'While the session is open the page keeps reading the gamepad (getGamepads) so the firmware answers on the config channel.',
    'Mientras la sesión está abierta, la página sigue leyendo el gamepad (getGamepads) para que el firmware atienda el canal de configuración.',
  ],
  'padrão (sem perfil custom)': ['default (no custom profile)', 'predeterminado (sin perfil personalizado)'],

  // desenho
  'Botões ABXY': ['ABXY buttons', 'Botones ABXY'],
  'Traseiros PL / PR': ['Back PL / PR', 'Traseros PL / PR'],
  'Controle em 3D: arraste pra girar': ['3D controller: drag to turn', 'Control en 3D: arrastra para girarlo'],
  'Este navegador não conseguiu abrir o 3D (WebGL desligado ou sem suporte).': [
    'This browser could not open the 3D view (WebGL is off or not supported).',
    'Este navegador no pudo abrir el 3D (WebGL apagado o sin soporte).',
  ],
}

// mensagens fixas q chegam do domain/application/adapters via Error.message
export const DOMAIN: Readonly<Record<string, Row>> = {
  'Não deu pra abrir o canal de config do controle. No Linux o Chrome precisa da regra udev 70-8bitdo-u2.rules pra abrir o hidraw.': [
    'Could not open the controller’s config channel. On Linux Chrome needs the udev rule 70-8bitdo-u2.rules to open the hidraw device.',
    'No se pudo abrir el canal de configuración del control. En Linux Chrome necesita la regla udev 70-8bitdo-u2.rules para abrir el hidraw.',
  ],
  'plano sem confirmação, nada foi gravado': ['plan not confirmed, nothing was written', 'plan sin confirmar, no se guardó nada'],
  'Conferência falhou: o controle devolveu outra configuração. O tema não foi mexido.': [
    'Check failed: the controller returned different settings. The theme was not touched.',
    'La comprobación falló: el control devolvió otra configuración. El tema no se tocó.',
  ],
  'nome tem q ser texto': ['the name must be text', 'el nombre tiene que ser texto'],
  'nome não cabe nos 32 bytes': ['the name does not fit in 32 bytes', 'el nombre no cabe en 32 bytes'],
  'máscara tem q ser lista de nomes ou hex': ['the mask must be a list of names or hex', 'la máscara tiene que ser una lista de nombres o hex'],
  'CRC do registro não confere': ['the record CRC does not match', 'el CRC del registro no coincide'],
}

export const TEXTS: Readonly<Record<string, Row>> = { ...UI, ...DOMAIN }
