"use strict";

const app = document.querySelector("#app");
const sheet = document.querySelector("#sheet");
const notice = document.querySelector("#toast");
const email = "user@example.com";
const houses = {
  norte: { name: "Casa do Norte", place: "Porto" },
  sul: { name: "Casa do Sul", place: "Alentejo" }
};
const controls = {
  tomadas: ["Tomadas", "plug"],
  portas: ["Portas", "door"],
  iluminacao: ["Iluminação", "lights"],
  clima: ["Clima", "ac"],
  rotacao: ["Rotação", "rotation"]
};
const customIcons = {
  back: '<path d="M20 12H4m0 0 7 7m-7-7 7-7"/>',
  next: '<path d="m9 6 6 6-6 6"/>',
  down: '<path d="m6 9 6 6 6-6"/>',
  x: '<path d="m5 5 14 14m0-14L5 19"/>',
  door: '<path d="M4 21h16M7 21V4h10v17m-3-8h.1"/>',
  power: '<path d="M12 3v9m-5-7a8.6 8.6 0 1 0 10 0"/>',
  moon: '<path d="M21 13.2A9 9 0 1 1 10.8 3a7 7 0 0 0 10.2 10.2Z"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  gear: '<circle cx="12" cy="12" r="3"/><path d="m10 3-1 3-3 1-3 1v3l2 2-1 4 2 2 3-1 2 3h3l1-3 3-1 3-1v-3l-2-2 1-4-2-2-3 1-2-3z"/>',
  wifi: '<path d="M3 9a15 15 0 0 1 18 0M6 13a10 10 0 0 1 12 0m-9 4a5 5 0 0 1 6 0m-3 3h.1"/>',
  sunrise: '<path d="M3 18h18M6 14a6 6 0 0 1 12 0M12 3v4m-3-1 3-3 3 3"/>',
  eye: '<path d="M2 12s4-6 10-6 10 6 10 6-4 6-10 6S2 12 2 12Z"/><circle cx="12" cy="12" r="2.5"/>'
};
const sampleScenes = [
  { name: "100% automatic", icon: "sunny", on: false },
  { name: "Wake up mode", icon: "sunrise", time: "07:00", on: false },
  { name: "50% Automatic", icon: "lights", on: false },
  { name: "Sleep Mode", icon: "moon", time: "01:00", on: true }
];
const rotationModes = {
  sun: "Siga o sol",
  ai: "Inteligência artificial",
  manual: "Manual",
  schedule: "Agendamento"
};
const anglePresets = Array.from({ length: 11 }, (_, i) => i * 32);
const days = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"];
const socketLabels = ["Tomada 01", "Tomada 02"];
const angleFormat = new Intl.NumberFormat("pt-PT", { maximumFractionDigits: 2 });
const displayAngle = value => angleFormat.format(value) + "°";
const initialHouse = angle => ({
  main: true, sockets: [true, false], doors: [false, true], lightOn: true, intensity: 30, lightMode: "Night",
  climateOn: true, temperature: 23, acMode: "Automático", rotationMode: null,
  current: angle, destination: null, moving: false, motionId: 0, schedule: [],
  scenes: sampleScenes.map(scene => ({ ...scene })), devices: []
});
const data = { norte: initialHouse(126.15), sul: initialHouse(137) };
const messages = [
  { title: "Iluminação", description: "Toda a iluminação desliga às 02h00.", icon: "lights", type: "Recomendações", target: "iluminacao" },
  { title: "Portas", description: "Verifique o estado da entrada lateral.", icon: "door", type: "Alertas", target: "portas" },
  { title: "Rotação", description: "O modo automático está disponível.", icon: "rotation", type: "Recomendações", target: "rotacao" },
  { title: "Clima", description: "Consulte a temperatura programada.", icon: "ac", type: "Recomendações", target: "clima" }
];
const state = {
  house: "norte", browse: "norte", grid: false, houseFrom: "painel", alertFrom: "painel",
  alertFilter: "All", notifications: true, unread: true, lastControl: "rotacao", door: 0,
  summary: "exterior", qrDeadline: 0, draft: null, device: null, rotationDay: 0, scheduleIndex: -1
};
const currentHouse = () => data[state.house];
const modelSrc = degrees => "assets/rotacao/" + String(Math.round(degrees) % 360).padStart(3, "0") + ".webp";
const titles = {
  painel: "Dashboard", acoes: "Smart Actions", perfil: "Profile", notificacoes: "Notificações",
  entrada: "Casas Em Movimento", login: "Login", registo: "Register", recuperar: "Forgot Password?", redefinir: "Reset Password",
  casas: "Escolher casa", selecionar: "Select House", mapa: "Select House", qr: "Acesso por QR",
  "editar-acao": "Smart Action", "adicionar-dispositivo": "Search for new device",
  "tipo-ligacao": "Ligação do dispositivo", "escolher-wifi": "Escolher rede",
  "localizacao-dispositivo": "Localização do dispositivo", "nome-dispositivo": "Nome do dispositivo",
  ...Object.fromEntries(Object.entries(controls).map(([key, [title]]) => [key, title]))
};
let route;
let qrTimer;
let feedbackTimer;

function escapeText(value) {
  return String(value).replace(/[&<>"']/g, char => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  })[char]);
}

function icon(name, classes = "") {
  const original = window.CEM_ICONS[name];
  if (original) {
    return `<svg class="icon ${classes}" viewBox="${original[0]}" aria-hidden="true">${original[1]}</svg>`;
  }
  return `<svg class="icon ${classes}" viewBox="0 0 24 24" fill="none" stroke="currentColor"
    stroke-width="1.55" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${customIcons[name]}</svg>`;
}

function iconButton(name, label, action, classes = "") {
  return `<button type="button" class="icon-button ${classes}" aria-label="${label}" ${action}>${icon(name)}</button>`;
}

function action(label, command, value = "", classes = "button", props = "") {
  return `<button type="button" class="${classes}" data-action="${command}" data-value="${value}" ${props}>${label}</button>`;
}

function link(label, target, classes = "button") {
  return `<a class="${classes}" href="#${target}" data-go="${target}">${label}</a>`;
}

function pressed(value) { return `aria-pressed="${value}"`; }

function toggle(label, command, value, checked) {
  return action('<span class="track" aria-hidden="true"><i></i></span>', command, value, "toggle",
    `aria-label="${escapeText(label)}" role="switch" aria-checked="${checked}"`);
}

function row(label, glyph, command, value = "") {
  return action(icon(glyph) + "<span>" + label + "</span>" + icon("next"), command, value, "row");
}

function bell() {
  return iconButton("notification", "Notificações", 'data-action="notificacoes"',
    "bell" + (state.unread && state.notifications ? " unread" : ""));
}

function houseHeader(plus = false) {
  const house = houses[state.house];
  return `<header class="topbar photo">
    <div class="house-cover" style="--cover: url('assets/${state.house}-cabecalho.webp')"></div>
    ${action(`<strong>${house.name} ${icon("down")}</strong><span class="title-line">${icon("location")}${house.place}</span>`,
      "selecionar", "", "house-trigger", 'aria-label="Escolher casa"')}
    <span class="bar-actions">${plus ? iconButton("plus", "Adicionar dispositivo", 'data-action="adicionar"', "border") : ""}${bell()}</span>
  </header>`;
}

function heading(name, back = "", trailing = "") {
  return `<header class="topbar">
    ${back ? iconButton("back", "Voltar", 'data-go="' + back + '"') : ""}
    <h1>${name}</h1>${trailing}
  </header>`;
}

function section(content, classes = "") {
  return `<section class="screen ${classes}">${content}</section>`;
}

function nav() {
  const pages = [["painel", "Dashboard", "dashboard"], [state.lastControl, "Home", "home"],
    ["acoes", "Smart Actions", "smart_action"], ["perfil", "Profile", "profile"]];
  const active = Object.hasOwn(controls, route) ? 1 : ["acoes", "editar-acao"].includes(route) ? 2 : route === "perfil" ? 3 : 0;
  return `<nav class="nav" aria-label="Navegação principal">${pages.map(([target, name, glyph], index) =>
    `<a class="nav-item" href="#${target}" data-go="${target}" ${index === active ? 'aria-current="page"' : ""}>
      ${icon(glyph)}<span>${name}</span></a>`).join("")}</nav>`;
}

function sceneCard(scene, index) {
  const title = escapeText(scene.name);
  return `<article class="card scene ${scene.on ? "on" : ""}" style="padding:0">
    ${action(`<span class="split">${icon(scene.icon)}${scene.time ? "<strong>" + escapeText(scene.time) + "</strong>" : ""}</span><span>${title}</span>`,
      "editar-acao", index, "plain scene-open", 'aria-label="Editar ' + title + '"')}
    <div class="split scene-foot"><small>${scene.on ? "On" : "Off"}</small>${toggle("Ativar " + scene.name, "ativar-acao", index, scene.on)}</div>
  </article>`;
}

function weather() {
  const readings = [["24 °C", "Máx"], ["85%", "Humidade"], ["75%", "Chuva"], ["24 km/h", "Vento"]];
  return `<div class="card weather">
    <div class="split"><div><h2>Outdoor</h2><small>Nublado</small></div>${icon("cloudy", "weather-icon")}</div>
    <dl>${readings.map(([value, name]) => `<div><dt>${name}</dt><dd>${value}</dd></div>`).join("")}</dl>
  </div>`;
}

function dashboard() {
  const home = currentHouse();
  const summary = state.summary === "exterior" ? weather() : `<div class="card stack compact">
    <div class="split"><h2>Iluminação</h2>${icon("lights")}</div>
    ${link(home.lightOn ? "Ligada · " + home.intensity + "%" : "Desligada", "iluminacao", "button")}
  </div>`;
  return houseHeader() + section(`
    <h1 class="sr">Dashboard</h1>
    <div class="stack compact">
      ${summary}
      <div class="tabline" aria-label="Resumo da casa">
        ${action("Exterior", "resumo", "exterior", "plain", pressed(state.summary === "exterior"))}
        ${action("Iluminação", "resumo", "luzes", "plain", pressed(state.summary === "luzes"))}
      </div>
    </div>
    <div class="card energy">
      ${icon("electricity")}<section><strong>45,6 kWh</strong><small>Energy saving</small></section>
      <section><strong>63,2 kWh</strong><small>Usage this month</small></section>
    </div>
    ${action("Toda a iluminação desliga às 02h00 " + icon("next"), "aviso-luzes", "", "button primary banner")}
    <section class="stack compact">
      <div class="split"><h2>Smart Actions</h2>${link("All", "acoes", "text-button")}</div>
      <div class="scenes">${home.scenes.slice(0, 2).map(sceneCard).join("")}</div>
    </section>
    ${action(`<span><strong>Master Controller</strong><small class="muted">Fechar e desligar a casa</small></span><span class="power">${icon("power")}</span>`,
      "master", "", "row master", pressed(home.main))}
  `);
}

function chips() {
  return `<nav class="chips" aria-label="Controlos da casa">
    ${Object.entries(controls).map(([target, [name, glyph]]) => `<a href="#${target}" data-go="${target}" data-control ${target === route ? 'aria-current="page"' : ""}>
      ${icon(glyph)}<span>${name}</span></a>`).join("")}
  </nav>`;
}

function closestPreset(home) {
  const value = home.moving && home.rotationMode === "manual" ? home.destination : home.current;
  return Math.round(value / 32) * 32;
}

function compass(home) {
  const preset = closestPreset(home);
  return `<section class="rotation-dial" aria-label="Seletor de posição de rotação">
    ${anglePresets.map(angle => {
      const arc = (angle / 320 * 264 - 132) * Math.PI / 180;
      const x = (50 + 39 * Math.sin(arc)).toFixed(2);
      const y = (59 - 47 * Math.cos(arc)).toFixed(2);
      return action(displayAngle(angle), "orientacao", angle, "angle-mark",
        `style="--mark-x:${x}%;--mark-y:${y}%" ${pressed(angle === preset)} ${home.rotationMode === "manual" ? "" : "disabled"}`);
    }).join("")}
    <figure class="rotation-model">
      <img id="house-model" src="${modelSrc(home.current)}" width="840" height="442"
        alt="Modelo 3D original da Casa em Movimento, visto na orientação atual" draggable="false">
      <figcaption><span class="sr">Posição atual: </span><strong id="current-angle">${displayAngle(home.current)}</strong></figcaption>
    </figure>
    ${action('<svg viewBox="0 0 42 36" aria-hidden="true"><path d="M11 3h20l9 15-9 15H11L2 18Z"/><rect x="17" y="14" width="8" height="8" rx="1"/></svg>',
      "parar-rotacao", "", "rotation-stop", 'aria-label="Parar rotação"' + (home.moving ? "" : " disabled"))}
  </section>`;
}

function plan(home) {
  let detail = '<div class="beam"></div>';
  if (route === "tomadas") {
    detail = `<div class="socket-points">${socketLabels.map((label, index) =>
      action(icon("plug"), "alternar-tomada", index, "icon-button socket-point",
        `aria-label="${label} na planta" ${pressed(home.sockets[index])}`)).join("")}</div>`;
  }
  if (route === "portas") {
    detail = home.doors.map((door, index) => action("<span></span>", "porta", index,
      "plan-door" + (index ? " side" : ""), `aria-label="Selecionar Porta ${index + 1} na planta" ${pressed(door)}`)).join("");
  }
  if (route === "clima") detail = `<div class="plan-air" data-on="${home.climateOn}">${'<span class="vent"></span>'.repeat(5)}</div>`;
  return `<div class="plan" aria-label="Planta da casa"><div class="plan-shape" data-on="${home.lightOn}">${detail}</div></div>`;
}

function sockets(home) {
  return `<div class="stack compact">
    <h2>Tomadas</h2>
    ${socketLabels.map((label, index) => {
      const on = home.sockets[index];
      return `<div class="row socket-row">${icon("plug")}
        <div class="fill"><strong>${label}</strong><small class="muted">${on ? "Ligada" : "Desligada"}</small></div>
        ${toggle(label, "alternar-tomada", index, on)}
      </div>`;
    }).join("")}
  </div>`;
}

function doors(home) {
  return `<div class="tabline">${home.doors.map((_, index) =>
    action("Porta 0" + (index + 1), "porta", index, "plain", pressed(state.door === index))).join("")}</div>
    <div class="stack compact">
      <h2>Porta</h2>
      <div class="segments">
        ${action("Aberta", "estado-porta", "true", "mode", pressed(home.doors[state.door]))}
        ${action("Fechar", "estado-porta", "false", "mode", pressed(!home.doors[state.door]))}
      </div>
    </div>`;
}

function lights(home) {
  return `<div class="row"><span class="fill">Iluminação geral</span>${toggle("Iluminação geral", "ligar-luzes", "", home.lightOn)}</div>
    <div class="stack compact">
      <h2>Modo</h2>
      <div class="mode-grid">
        ${["Night", "Daylight"].map((mode, index) => action(icon(index ? "sunny" : "moon") + mode,
          "modo-luz", mode, "mode", pressed(home.lightMode === mode))).join("")}
      </div>
    </div>
    <div class="stack compact">
      <h2>Intensidade</h2>
      <label class="card range-row">${icon("lights")}
        <input type="range" min="0" max="100" value="${home.intensity}" data-input="intensity" aria-label="Intensidade da luz" ${home.lightOn ? "" : "disabled"}>
        <output id="intensity">${home.intensity}%</output>
      </label>
    </div>`;
}

function climate(home) {
  const fraction = (home.temperature - 19) / 13;
  return `<div class="row"><span class="fill">Ar condicionado</span>${toggle("Ar condicionado", "ligar-clima", "", home.climateOn)}</div>
    <h2>Temperatura</h2>
    <div class="dial">
      ${iconButton("minus", "Diminuir temperatura", 'data-action="temperatura" data-value="-1"' + (home.climateOn ? "" : " disabled"))}
      <div class="ring">
        <svg viewBox="0 0 120 120" aria-hidden="true"><path d="M26 101a44 44 0 1 1 68 0" fill="none" stroke="#203257" stroke-width="7"/>
        <path d="M26 101a44 44 0 1 1 68 0" pathLength="100" fill="none" stroke="var(--accent)" stroke-width="7" stroke-linecap="round" stroke-dasharray="${36 + fraction * 64} 100"/></svg>
        <span><strong>${home.temperature}°</strong><small>19–32 °C</small></span>
      </div>
      ${iconButton("plus", "Aumentar temperatura", 'data-action="temperatura" data-value="1"' + (home.climateOn ? "" : " disabled"))}
    </div>
    <label class="field">Modo${selectFor("acMode", ["Automático", "Frio", "Quente", "Ventilação", "Desumidificação"], home.acMode)}</label>`;
}

function selectFor(name, items, selected, type = "data-input") {
  return `<select name="${name}" ${type}="${name}">${items.map(value =>
    `<option value="${escapeText(value)}" ${value === selected ? "selected" : ""}>${escapeText(value)}</option>`).join("")}</select>`;
}

function rotation(home) {
  return `<div class="rotation-controls">
    <label class="sr" for="rotation-floor">Piso</label>
    <select class="select rotation-floor" id="rotation-floor"><option>Rés do Chão</option></select>
    <div class="rotation-modes" role="group" aria-label="Modos de rotação">
      ${Object.entries(rotationModes).map(([key, label]) => `<div class="rotation-mode">
        <span>${label}</span>
        ${key === "manual" && home.rotationMode === key ?
          '<form class="rotation-angle-form" data-form="angulo-rotacao"><input type="number" inputmode="decimal" enterkeyhint="go" min="0" max="320" step="any" name="angle" placeholder="0..320" aria-label="Ângulo manual, de 0 a 320 graus" required></form>' : ""}
        ${toggle(label, "modo-rotacao", key, home.rotationMode === key)}
      </div>`).join("")}
    </div>
    ${rotationSchedule(home)}
  </div>`;
}

function rotationSchedule(home) {
  const rows = home.schedule.map((entry, index) => ({ ...entry, index }))
    .filter(entry => entry.day === state.rotationDay).sort((a, b) => a.time.localeCompare(b.time));
  return `<section class="rotation-schedule" aria-label="Agendamento semanal">
    <div class="schedule-days" aria-label="Dia da semana">${days.map((day, index) =>
      action(day, "dia-rotacao", index, "soft", pressed(index === state.rotationDay))).join("")}</div>
    <table class="schedule-table">
      <thead><tr><th scope="col">Agend.</th><th scope="col">Hora</th><th scope="col">Modo</th><th scope="col">Posição</th></tr></thead>
      <tbody>${rows.map(entry => `<tr>
        <td>${action(entry.on ? "✓" : "", "ativar-horario", entry.index, "plain schedule-check",
          `aria-label="Ativar horário das ${entry.time}" ${pressed(entry.on)}`)}</td>
        <td>${action(entry.time, "editar-horario", entry.index, "plain schedule-time", `aria-label="Editar horário das ${entry.time}"`)}</td>
        <td>${rotationModes[entry.mode]}</td><td>${entry.angle === null ? "—" : displayAngle(entry.angle)}</td>
      </tr>`).join("")}</tbody>
    </table>
    ${home.rotationMode === "schedule" ? action(icon("plus") + "Adicionar horário", "editar-horario", -1, "button") : ""}
  </section>`;
}

function houseControls() {
  const home = currentHouse();
  const body = { tomadas: sockets, portas: doors, iluminacao: lights, clima: climate, rotacao: rotation }[route];
  return houseHeader(true) + section(`<h1 class="sr">${titles[route]}</h1>
    ${route === "rotacao" ? compass(home) : plan(home)}${chips()}${body(home)}`);
}

function field(label, name, config = {}) {
  const { type = "text", value = "", attrs = "" } = config;
  return `<label class="field">${label}<input type="${type}" name="${name}" value="${escapeText(value)}" ${attrs}></label>`;
}

function splash() {
  return section(`<h1 class="sr">Casas Em Movimento</h1>
    <div class="brand"><img src="assets/logo.png" width="227" height="162" alt="Casas Em Movimento"></div>
    <svg class="splash-house" viewBox="0 0 170 130" aria-hidden="true">
      <path d="M12 116V65l46-43 50 42v52zm45-94v94m-45-51h126v51H12" fill="none" stroke="#6983bd" stroke-width="1"/>
      <path d="m44 87 76-76 45 45-76 74z" fill="#7899f3" fill-opacity=".72"/>
    </svg>
    <p class="center accent">Intelligent. Safe. Easy.</p>
    ${link("Entrar", "login", "button primary")}`, "auth splash");
}

function auth() {
  const authContent = {
    login: {
      form: field("Email", "email", { type: "email", value: email, attrs: 'autocomplete="off"' }) +
        field("Password", "password", { type: "password", attrs: 'autocomplete="off" placeholder="Password"' }) +
        `<div class="split"><span></span>${link("Forgot Password?", "recuperar", "text-button")}</div>`,
      label: "Login",
      foot: `<p class="auth-foot">New Here? ${link("Register", "registo", "text-button")}</p>`
    },
    registo: {
      form: field("Email", "email", { type: "email", value: email, attrs: 'autocomplete="off"' }) +
        field("Password", "password", { type: "password", attrs: 'autocomplete="off"' }) +
        field("Confirm Password", "confirmation", { type: "password", attrs: 'autocomplete="off"' }),
      label: "Register",
      foot: `<p class="auth-foot">Joined us before? ${link("Login", "login", "text-button")}</p>`
    },
    recuperar: {
      description: "Introduza o email associado à conta.",
      form: field("Email", "email", { type: "email", value: email, attrs: 'autocomplete="off"' }),
      label: "Submit", foot: link("Voltar ao login", "login", "text-button center")
    },
    redefinir: {
      form: field("New Password", "password", { type: "password", attrs: 'autocomplete="off"' }) +
        field("Confirm New Password", "confirmation", { type: "password", attrs: 'autocomplete="off"' }),
      label: "Submit", foot: link("Voltar ao login", "login", "text-button center")
    }
  }[route];
  return section(`<div class="brand"><img src="assets/logo.png" width="227" height="162" alt="Casas Em Movimento"></div>
    <h1>${titles[route]}</h1>
    ${authContent.description ? '<p class="muted">' + authContent.description + '</p>' : ""}
    <form class="stack" data-form="${route}">${authContent.form}<button class="button primary">${authContent.label}</button></form>
    ${authContent.foot ?? ""}`, "auth");
}

function housePhoto(id) {
  const house = houses[id];
  return `<button class="card photo-card" type="button" data-action="entrar-casa" data-value="${id}" ${id === "sul" ? "data-sul" : ""}>
    <img src="assets/${id}.webp" alt="">
    <span class="house-caption"><strong>${house.name}</strong><span class="title-line">${icon("location")}${house.place}</span></span>
  </button>`;
}

function chooser() {
  return heading("Olá", "login", '<div class="bar-actions">' +
    iconButton("dashboard", state.grid ? "Ver carrossel" : "Ver grelha", 'data-action="grelha"') + '</div>') +
    section(`<p class="muted">${email}</p>
      ${state.grid ? '<div class="house-card-grid">' + Object.keys(houses).map(housePhoto).join("") + '</div>' : housePhoto(state.browse)}
      <div class="dots" aria-label="Casas">${Object.entries(houses).map(([id, house]) =>
        action(house.name, "ver-casa", id, "dotted", pressed(id === state.browse))).join("")}</div>
      ${action(icon("password") + "Abrir casa por QR", "abrir-qr", state.browse, "button primary")}`);
}

function houseSelection() {
  const list = `<div class="stack house-list">${Object.entries(houses).map(([id, house]) =>
    action(`<img src="assets/${id}.webp" alt=""><span><strong>${house.name}</strong><span class="list-location">${icon("location")}${house.place}</span></span>${icon("next")}`,
      "entrar-casa", id, "row")).join("")}</div>`;
  const map = `<div class="map"><img src="assets/mapa.webp" alt="Mapa de Portugal">
    ${action("Casa do Norte", "entrar-casa", "norte", "button primary pin norte")}
    ${action("Casa do Sul", "entrar-casa", "sul", "button pin sul")}</div>`;
  return heading("Select House", route === "mapa" ? "selecionar" : state.houseFrom) + section(`
    ${route === "mapa" ? map + link("Ver lista", "selecionar") : list + link(icon("location") + "Ver no mapa", "mapa")}
  `, "topped");
}

function demoCode() {
  let seed = 2023;
  let cells = "";
  const corners = [[0, 0], [22, 0], [0, 22]];
  for (let y = 0; y < 29; y++) {
    for (let x = 0; x < 29; x++) {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      const corner = corners.find(([a, b]) => x >= a - 1 && x <= a + 7 && y >= b - 1 && y <= b + 7);
      if (corner) {
        const [u, v] = [x - corner[0], y - corner[1]];
        if (u < 0 || v < 0 || u > 6 || v > 6) continue;
        if (u !== 0 && u !== 6 && v !== 0 && v !== 6 && !(u >= 2 && u <= 4 && v >= 2 && v <= 4)) continue;
      } else if (seed % 13 < 7) continue;
      cells += "M" + (x + 4) + " " + (y + 4) + "h1v1h-1z";
    }
  }
  return `<svg viewBox="0 0 37 37" role="img" aria-label="Código QR de demonstração">
    <rect width="37" height="37" fill="#fff"/><path d="${cells}" fill="#071126" shape-rendering="crispEdges"/>
  </svg>`;
}

function qr() {
  const house = houses[state.browse];
  return heading(house.name, "casas") + section(`<p class="center muted">Segure perto do leitor</p>
    <div class="card qr-card center">${demoCode()}<p>${email}</p></div>
    <p class="center muted">Chave válida por <strong id="countdown">00:32</strong></p>
    ${action("Simular leitura", "ler-qr", "", "button primary", 'id="read-qr"')}
  `, "topped");
}

function actionList() {
  return houseHeader() + section(`<div class="split"><h1>Smart Actions</h1>
    ${action(icon("plus") + "New", "editar-acao", -1, "button")}</div>
    <div class="scenes">${currentHouse().scenes.map(sceneCard).join("")}</div>`);
}

const sceneOptions = {
  portas: ["Manter", "Todas fechadas", "Todas abertas"],
  iluminacao: ["Manter", "Desligar", "Night", "Daylight"],
  clima: ["Manter", "Desligar", "19 °C", "23 °C", "26 °C"],
  rotacao: ["Manter", ...Object.values(rotationModes)]
};
const sceneGlyphs = [["sunny", "Sol"], ["sunrise", "Nascer do sol"], ["moon", "Lua"], ["lights", "Luz"], ["rotation", "Rotação"], ["clock", "Relógio"]];

function actionEditor() {
  const draft = state.draft;
  return heading(draft.index < 0 ? "New Action" : "Smart Action", "acoes",
    '<button class="button primary" form="scene-form">Save</button>') +
    section(`<form id="scene-form" class="stack" data-form="acao">
      ${field("Name", "sceneName", { value: draft.name, attrs: 'required maxlength="48" data-draft="name"' })}
      <div class="stack compact">
        <h2>Ícone</h2>
        <div class="segments scene-icons">${sceneGlyphs.map(([glyph, label]) =>
          action(icon(glyph), "icone-acao", glyph, "mode", `aria-label="${label}" ${pressed(draft.icon === glyph)}`)).join("")}</div>
      </div>
      <div class="stack">
        <h2>Configurações</h2>
        ${Object.entries(sceneOptions).map(([key, options]) =>
          `<label class="field">${controls[key][0]}${selectFor(key, options, draft[key] ?? "Manter", "data-draft")}</label>`).join("")}
        ${draft.rotacao === "Manual" ? field("Destino de rotação (°)", "sceneAngle", {
          type: "number", value: draft.angle ?? 160, attrs: 'min="0" max="320" step="any" required data-draft="angle"'
        }) : ""}
        ${field("Hora", "sceneTime", { type: "time", value: draft.time ?? "", attrs: 'data-draft="time"' })}
      </div>
      <div class="row"><span class="fill">Ativar Smart Action</span>${toggle("Ativar Smart Action", "ativar-rascunho", "", draft.on)}</div>
    </form>`, "topped");
}

function notifications() {
  const groups = ["All", "Alertas", "Recomendações"];
  const filtered = messages.map((entry, index) => ({ ...entry, index }))
    .filter(entry => state.alertFilter === "All" || state.alertFilter === entry.type);
  return heading("Notificações", state.alertFrom) + section(`
    <div class="tabline">${groups.map(group =>
      action(group, "filtrar", group, "plain", pressed(group === state.alertFilter))).join("")}</div>
    <div class="stack notice-list">${filtered.map(item => row(
      "<strong>" + item.title + "</strong> <small>" + item.description + "</small>", item.icon, "ler-notificacao", item.index)).join("")}
    </div>`);
}

function profile() {
  return heading("Profile", "", bell()) + section(`
    <div class="profile-intro stack center">
      <span class="profile-badge">${icon("profile")}</span><h2>Conta de demonstração</h2><p class="muted">${email}</p>
    </div>
    <div class="stack compact">
      ${row("Detalhes da Conta", "profile", "detalhes")}
      ${row("Houses", "home", "selecionar")}
      <div class="row">${icon("notification")}<span class="fill">Notificações</span>${toggle("Ativar notificações", "alternar-notices", "", state.notifications)}</div>
      ${row("Configurações", "gear", "configuracoes")}
    </div>
    <div class="stack compact">
      ${Object.keys(profileLinks).map(label => action(label, "info-perfil", label, "plain profile-link")).join("")}
    </div>
    ${action("Sair", "sair", "", "button")}`);
}

const profileLinks = {
  "Central de Ajuda": "Escolha uma casa e abra Home para experimentar os controlos.",
  "Política de Privacidade": "Os dados e estados de demonstração ficam nesta sessão do navegador.",
  "Acessibilidade": "Use os controlos por toque ou navegue com Tab, Enter e as setas nos seletores.",
  "Contrato do Utilizador": "Esta sessão apresenta a interface de demonstração da App CeM."
};

const equipment = {
  iluminacao: ["SX - 103", "CP - 103"],
  portas: ["PT - 01", "PT - 02"],
  clima: ["AC - 01", "AC - 02"]
};
const newDevice = () => ({ from: route, kind: "iluminacao", id: "", connection: "Wireless", wifi: "", location: 20, name: "" });

function devices() {
  const device = state.device;
  const [category, glyph] = controls[device.kind];
  const cards = equipment[device.kind].map(name =>
    action(icon(glyph) + "<strong>" + name + "</strong><small class=\"muted\">" + category + "</small>",
      "equipamento", name, "tile", `aria-label="${name}" ${pressed(name === device.id)}`)).join("");
  return heading(titles[route], device.from) + section(`
    <div class="tabline">${Object.keys(equipment).map(key =>
      action(controls[key][0], "tipo-equipamento", key, "plain", pressed(device.kind === key))).join("")}</div>
    <div class="device-grid">${cards}</div>
    ${action("NEXT", "confirmar-equipamento", "", "button primary", device.id ? "" : "disabled")}
  `, "topped");
}

function deviceWizard() {
  const device = state.device;
  const ethernet = device.connection === "Ethernet";
  const wifi = route === "escolher-wifi";
  const location = route === "localizacao-dispositivo";
  const config = {
    "tipo-ligacao": {
      label: "Escolha o tipo de ligação",
      content: '<div class="stack compact">' + ["Ethernet", "Wireless"].map(item =>
        action(icon(item === "Ethernet" ? "plug" : "wifi") + item, "ligacao", item, "mode", pressed(device.connection === item))).join("") +
        "</div>" + link("NEXT", ethernet ? "localizacao-dispositivo" : "escolher-wifi", "button primary"),
      back: "adicionar-dispositivo"
    },
    "escolher-wifi": {
      label: "Selecione uma rede Wi-Fi",
      content: '<div class="stack compact">' + ["CEM_Demo", "CEM_Demo_2", "CEM_Demo_3"].map(name =>
        row(name, "wifi", "ligar-wifi", name)).join("") + "</div>",
      back: "tipo-ligacao"
    },
    "localizacao-dispositivo": {
      label: "Selecione um ponto na planta",
      content: '<div class="card location-grid" aria-label="Planta da casa">' + Array.from({ length: 45 }, (_, index) =>
        action("", "ponto", index, "plain", `aria-label="Linha ${Math.floor(index / 9) + 1}, posição ${index % 9 + 1}" ${pressed(device.location === index)}`)).join("") +
        "</div>" + link("NEXT", "nome-dispositivo", "button primary"),
      back: ethernet ? "tipo-ligacao" : "escolher-wifi"
    },
    "nome-dispositivo": {
      label: "Name the device",
      content: '<form class="stack" data-form="dispositivo">' +
        field("Nome", "name", { value: device.name, attrs: 'placeholder="Sala" maxlength="48" data-device="name"' }) +
        '<button class="button primary">ADD DEVICE</button></form>',
      back: "localizacao-dispositivo"
    }
  }[route];
  const intro = wifi || location ? '<h2 class="center">' + config.label + "</h2>" : '<h2>' + config.label + '</h2>';
  return heading(titles[route], config.back) + section(intro + config.content, "topped");
}

const screens = {
  painel: dashboard, casas: chooser, selecionar: houseSelection, mapa: houseSelection,
  qr, acoes: actionList, "editar-acao": actionEditor, notificacoes: notifications, perfil: profile,
  entrada: splash, login: auth, registo: auth, recuperar: auth, redefinir: auth,
  "adicionar-dispositivo": devices, "tipo-ligacao": deviceWizard, "escolher-wifi": deviceWizard,
  "localizacao-dispositivo": deviceWizard, "nome-dispositivo": deviceWizard,
  ...Object.fromEntries(Object.keys(controls).map(key => [key, houseControls]))
};
const accountRoutes = ["entrada", "login", "registo", "recuperar", "redefinir"];
const fullScreenRoutes = new Set([...accountRoutes, "casas", "qr"]);

function readRoute() {
  const hash = location.hash.slice(1);
  return Object.hasOwn(screens, hash) ? hash : "painel";
}

function go(target) {
  if (!Object.hasOwn(screens, target)) return;
  if (sheet.open) sheet.close();
  if (location.hash !== "#" + target) history.pushState(null, "", "#" + target);
  render(target);
}

function render(target = route) {
  clearInterval(qrTimer);
  const changed = target !== route;
  const scrollY = window.scrollY;
  const focused = document.activeElement?.dataset;
  const focusedLabel = document.activeElement?.getAttribute("aria-label");
  route = target;
  if (route === "qr" && !state.qrDeadline) state.qrDeadline = Date.now() + 32000;
  if (route === "editar-acao" && !state.draft) startDraft(-1);
  if ((route === "adicionar-dispositivo" || route.endsWith("-dispositivo") ||
    route === "tipo-ligacao" || route === "escolher-wifi") && !state.device) {
    state.device = { ...newDevice(), from: "portas" };
  }
  const navOn = !fullScreenRoutes.has(route);
  app.dataset.house = accountRoutes.includes(route) ? "norte" : route === "qr" ? state.browse : state.house;
  app.dataset.shell = navOn ? "nav" : "full";
  app.dataset.route = route;
  app.innerHTML = screens[route]() + (navOn ? nav() : "");
  document.title = titles[route] + " · CeM 2023";
  window.scrollTo(0, changed ? 0 : scrollY);
  if (!changed && focused?.action) {
    [...app.querySelectorAll("[data-action]")].find(node =>
      node.dataset.action === focused.action && node.dataset.value === focused.value &&
      node.getAttribute("aria-label") === focusedLabel
    )?.focus({ preventScroll: true });
  }
  if (route === "qr") {
    tickQr();
    qrTimer = setInterval(tickQr, 250);
  }
  if (route === "casas" && !state.grid) trackHouseSwipe();
}

function toast(text) {
  clearTimeout(feedbackTimer);
  notice.textContent = text;
  notice.hidden = false;
  feedbackTimer = setTimeout(() => { notice.hidden = true; }, 2450);
}

function showSheet(title, body, buttons = "") {
  sheet.innerHTML = `<div><div class="split"><h2 id="sheet-title">${title}</h2>
    ${iconButton("x", "Fechar", 'data-action="fechar-painel"')}</div>
    ${body}${buttons}</div>`;
  if (!sheet.open) sheet.showModal();
}

function switchHouse(house) {
  state.house = house;
  state.browse = house;
  state.summary = "exterior";
  state.door = 0;
  go("painel");
}

function trackHouseSwipe() {
  const card = app.querySelector(".photo-card");
  let start;
  let swiped = false;
  card.addEventListener("pointerdown", event => { start = [event.clientX, event.clientY]; });
  card.addEventListener("pointercancel", () => { start = null; });
  card.addEventListener("pointerup", event => {
    if (!start) return;
    const dx = event.clientX - start[0];
    const dy = event.clientY - start[1];
    start = null;
    if (Math.abs(dx) < 38 || Math.abs(dx) < Math.abs(dy) * 1.2) return;
    swiped = true;
    state.browse = state.browse === "norte" ? "sul" : "norte";
    setTimeout(() => render(), 0);
  });
  card.addEventListener("click", event => { if (swiped) event.stopPropagation(); });
}

function tickQr() {
  const seconds = Math.max(0, Math.ceil((state.qrDeadline - Date.now()) / 1000));
  const countdown = document.querySelector("#countdown");
  const button = document.querySelector("#read-qr");
  const time = "00:" + String(seconds).padStart(2, "0");
  if (countdown.textContent !== time) countdown.textContent = time;
  const label = seconds ? "Simular leitura" : "Renovar chave";
  if (button.textContent !== label) button.textContent = label;
}

function startDraft(index) {
  const scene = currentHouse().scenes[index];
  state.draft = { ...(scene ?? { name: "", icon: "sunny", on: false }), index };
}

function stopMotion(home) {
  home.motionId++;
  home.moving = false;
}

function launchMotion(home, target) {
  if (!Number.isFinite(target) || target < 0 || target > 320) return;
  if (home.moving && home.destination === target) return;
  const motion = ++home.motionId;
  home.destination = target;
  const origin = home.current;
  const delta = target - origin;
  const duration = delta && !matchMedia("(prefers-reduced-motion: reduce)").matches ? 820 : 0;
  const start = performance.now();
  home.moving = true;
  render();
  const advance = now => {
    if (home.motionId !== motion) return;
    const fraction = duration ? Math.min(1, (now - start) / duration) : 1;
    home.current = fraction === 1 ? target : origin + fraction * delta;
    const image = document.querySelector("#house-model");
    const visible = route === "rotacao" && image && home === currentHouse();
    if (visible) {
      const source = modelSrc(home.current);
      if (image.getAttribute("src") !== source) image.setAttribute("src", source);
      document.querySelector("#current-angle").textContent = displayAngle(home.current);
    }
    if (fraction < 1) {
      requestAnimationFrame(advance);
      return;
    }
    home.moving = false;
    if (visible) render();
  };
  requestAnimationFrame(advance);
}

function changeRotationMode(home, mode) {
  if (home.rotationMode === mode) {
    stopMotion(home);
    home.rotationMode = null;
    render();
    return;
  }
  stopMotion(home);
  home.rotationMode = mode;
  if (mode === "sun") launchMotion(home, 132.84);
  else render();
}

function editSchedule(home, index) {
  state.scheduleIndex = index;
  const entry = home.schedule[index] ?? { time: "07:00", mode: "manual", angle: 160, on: true };
  const choices = ["sun", "ai", "manual"].map(mode =>
    `<option value="${mode}" ${mode === entry.mode ? "selected" : ""}>${rotationModes[mode]}</option>`).join("");
  showSheet("Horário de rotação · " + days[state.rotationDay], `
    <form class="stack" id="schedule-form" data-form="horario">
      ${field("Hora", "time", { type: "time", value: entry.time, attrs: "required" })}
      <label class="field">Modo<select name="mode" data-input="scheduleMode">${choices}</select></label>
      ${field("Posição (°)", "position", { type: "number", value: entry.angle ?? 160,
        attrs: 'min="0" max="320" step="any" required ' + (entry.mode === "manual" ? "" : "disabled") })}
      <button class="button primary">Guardar horário</button>
    </form>`);
}

function master(home) {
  if (!home.main) {
    home.main = true;
    home.lightOn = true;
    home.climateOn = true;
    render();
    return;
  }
  showSheet("Master Controller", "<p>Fechar as portas, desligar as tomadas, a iluminação e o clima e desativar as Smart Actions?</p>",
    action("Fechar e desligar", "confirmar-master", "", "button primary"));
}

const commands = {
  "selecionar"() { state.houseFrom = route; go("selecionar"); },
  "notificacoes"() { state.alertFrom = route; go("notificacoes"); },
  "adicionar"() { state.device = newDevice(); go("adicionar-dispositivo"); },
  "grelha"() { state.grid = !state.grid; render(); },
  "ver-casa"(house) { state.browse = house; if (state.grid) state.grid = false; render(); },
  "entrar-casa": switchHouse,
  "abrir-qr"(house) { state.browse = house; state.qrDeadline = Date.now() + 32000; go("qr"); },
  "ler-qr"() {
    if (Date.now() >= state.qrDeadline) { state.qrDeadline = Date.now() + 32000; tickQr(); return; }
    switchHouse(state.browse);
    toast("Acesso simulado confirmado");
  },
  "resumo"(value) { state.summary = value; render(); },
  "aviso-luzes"() {
    showSheet("Iluminação às 02h00", "<p>A iluminação está programada para se desligar às 02h00.</p>",
      link("Ver iluminação", "iluminacao", "button primary"));
  },
  "porta"(index) { state.door = Number(index); render(); },
  "estado-porta"(value, home) { home.doors[state.door] = value === "true"; render(); },
  "alternar-tomada"(index, home) { home.sockets[index] = !home.sockets[index]; render(); },
  "ligar-luzes"(_, home) { home.lightOn = !home.lightOn; render(); },
  "modo-luz"(value, home) { home.lightMode = value; home.lightOn = true; render(); },
  "ligar-clima"(_, home) { home.climateOn = !home.climateOn; render(); },
  "temperatura"(step, home) { home.temperature = Math.max(19, Math.min(32, home.temperature + Number(step))); render(); },
  "modo-rotacao"(value, home) { changeRotationMode(home, value); },
  "orientacao"(value, home) { if (home.rotationMode === "manual") launchMotion(home, Number(value)); },
  "parar-rotacao"(_, home) { stopMotion(home); render(); },
  "dia-rotacao"(value) { state.rotationDay = Number(value); render(); },
  "editar-horario"(value, home) { editSchedule(home, Number(value)); },
  "ativar-horario"(value, home) {
    const entry = home.schedule[value];
    entry.on = !entry.on;
    render();
  },
  "master"(_, home) { master(home); },
  "confirmar-master"(_, home) {
    home.main = false;
    home.sockets.fill(false);
    home.doors.fill(false);
    home.lightOn = false;
    home.climateOn = false;
    home.scenes.forEach(scene => { scene.on = false; });
    sheet.close();
    render();
    toast("Casa em modo de encerramento");
  },
  "editar-acao"(index) { startDraft(Number(index)); go("editar-acao"); },
  "ativar-acao"(index, home) { const scene = home.scenes[index]; scene.on = !scene.on; render(); },
  "ativar-rascunho"() { state.draft.on = !state.draft.on; render(); },
  "icone-acao"(glyph) { state.draft.icon = glyph; render(); },
  "filtrar"(value) { state.alertFilter = value; render(); },
  "ler-notificacao"(index) {
    const item = messages[index];
    state.unread = false;
    render();
    showSheet(item.title, "<p>" + item.description + "</p>", link("Abrir " + item.title, item.target, "button primary"));
  },
  "detalhes"() { showSheet("Detalhes da Conta", "<p>" + email + "</p>"); },
  "alternar-notices"() { state.notifications = !state.notifications; render(); },
  "configuracoes"(_, home) {
    const devices = home.devices.map(device => "<li>" + escapeText(device.name) + " · " + controls[device.kind][0] + "</li>").join("");
    showSheet("Configurações", devices ? "<ul>" + devices + "</ul>" : "<p>Dispositivos adicionados nesta casa: 0.</p>",
      action("Adicionar dispositivo", "adicionar", "", "button primary"));
  },
  "info-perfil"(label) { showSheet(label, "<p>" + profileLinks[label] + "</p>"); },
  "sair"() { showSheet("Sair", "<p>Terminar a sessão de demonstração?</p>", action("Sair", "confirmar-sair", "", "button primary")); },
  "confirmar-sair"() { state.lastControl = "rotacao"; go("entrada"); },
  "fechar-painel"() { sheet.close(); },
  "tipo-equipamento"(value) { state.device.kind = value; state.device.id = ""; render(); },
  "equipamento"(value) { state.device.id = value; render(); },
  "confirmar-equipamento"() { if (state.device.id) go("tipo-ligacao"); },
  "ligacao"(value) { state.device.connection = value; render(); },
  "ligar-wifi"(value) { state.device.wifi = value; go("localizacao-dispositivo"); },
  "ponto"(value) { state.device.location = Number(value); render(); }
};

const forms = {
  login() { state.lastControl = "rotacao"; go("casas"); },
  registo() { state.lastControl = "rotacao"; go("casas"); toast("Conta de demonstração criada"); },
  recuperar() { go("redefinir"); toast("Pedido de recuperação simulado"); },
  redefinir() { go("login"); toast("Palavra-passe de demonstração reposta"); },
  acao() {
    const draft = state.draft;
    const { index, ...entry } = draft;
    entry.name = entry.name.trim();
    if (!entry.name) { toast("Indique o nome da Smart Action"); return; }
    if (index < 0) currentHouse().scenes.push(entry);
    else currentHouse().scenes[index] = entry;
    state.draft = null;
    go("acoes");
    toast("Smart Action guardada");
  },
  "angulo-rotacao"(form) {
    const home = currentHouse();
    if (home.rotationMode === "manual") launchMotion(home, Number(form.elements.angle.value));
  },
  horario(form) {
    const home = currentHouse();
    const index = state.scheduleIndex;
    const { time, mode, position } = form.elements;
    const entry = { day: state.rotationDay, time: time.value, mode: mode.value,
      angle: mode.value === "manual" ? Number(position.value) : null, on: home.schedule[index]?.on ?? true };
    if (index < 0) home.schedule.push(entry);
    else home.schedule[index] = entry;
    sheet.close();
    render();
  },
  dispositivo() {
    const { from, ...device } = state.device;
    device.name = device.name.trim() || "Sala";
    currentHouse().devices.push(device);
    state.device = null;
    go(from);
    toast(device.name + " adicionado");
  }
};

function activate(control) {
  if (control.dataset.go) {
    if (control.hasAttribute("data-control")) state.lastControl = control.dataset.go;
    go(control.dataset.go);
  } else {
    commands[control.dataset.action](control.dataset.value, currentHouse());
  }
}

const interactive = "[data-action], [data-go]";
let touchDown;
let touchHandled;
let tapTimer;

document.addEventListener("pointerdown", event => {
  clearTimeout(tapTimer);
  touchHandled = null;
  const control = event.target.closest(interactive);
  if (control && event.pointerType === "touch" && event.isPrimary) {
    touchDown = { control, id: event.pointerId, x: event.clientX, y: event.clientY };
  }
});
document.addEventListener("pointercancel", () => { touchDown = null; });
document.addEventListener("pointerup", event => {
  if (touchDown?.id !== event.pointerId) return;
  const { control, x, y } = touchDown;
  touchDown = null;
  if (Math.hypot(event.clientX - x, event.clientY - y) > 12) return;
  // Recover a tap if the browser omits the native click after a screen-changing swipe.
  tapTimer = setTimeout(() => {
    if (!control.isConnected || control.disabled) return;
    touchHandled = control;
    activate(control);
  }, 75);
});
document.addEventListener("click", event => {
  const control = event.target.closest(interactive);
  if (!control || control.disabled) return;
  if (control instanceof HTMLAnchorElement && (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey)) return;
  clearTimeout(tapTimer);
  if (control.dataset.go) event.preventDefault();
  if (control !== touchHandled || !event.detail) activate(control);
});

document.addEventListener("input", event => {
  const { dataset, value } = event.target;
  if (dataset.draft) state.draft[dataset.draft] = value;
  if (dataset.device) state.device[dataset.device] = value;
  if (dataset.input === "intensity") {
    currentHouse().intensity = Number(value);
    document.querySelector("#intensity").textContent = value + "%";
  }
});
document.addEventListener("change", event => {
  const { dataset, value } = event.target;
  if (dataset.input === "scheduleMode") event.target.form.elements.position.disabled = value !== "manual";
  if (dataset.input === "acMode") currentHouse().acMode = value;
  if (dataset.draft === "rotacao") render();
  const form = event.target.form;
  if (form?.dataset.form === "angulo-rotacao" && value !== "") {
    setTimeout(() => { if (form.isConnected) form.requestSubmit(); }, 180);
  }
});
document.addEventListener("submit", event => {
  if (!event.target.dataset.form) return;
  event.preventDefault();
  forms[event.target.dataset.form](event.target);
});
window.addEventListener("hashchange", () => { if (readRoute() !== route) render(readRoute()); });
window.addEventListener("popstate", () => { if (readRoute() !== route) render(readRoute()); });
render(readRoute());
