// Roda antes do app, só na demonstração. Põe os dados de demo/dados.json no navegador, com as datas trazidas para hoje.
// Recarrega os originais quando o dia vira, na primeira vez e com ?zerar no endereço.
(function () {
  // Dia em que os dados foram copiados: o "hoje" de demo/dados.json.
  var BASE = new Date(2026, 11, 22)
  var hoje = new Date(); hoje.setHours(0, 0, 0, 0)
  var dias = Math.round((hoje - BASE) / 864e5)

  function chave(d) { return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2) }
  function mais(d, n) { d = new Date(d); d.setDate(d.getDate() + n); return d }

  // O que era de hoje continua hoje. O resto anda em semanas inteiras, para a feira de sábado cair no sábado.
  // A última feira (domingo, 2 dias antes da base) precisa ficar antes de hoje; a próxima (5 dias depois), depois de hoje.
  var passado = Math.floor((dias + 1) / 7) * 7
  var futuro = Math.floor((dias + 2) / 7) * 7
  function anda(d) { return d < BASE ? passado : d < mais(BASE, 1) ? dias : futuro }
  function hora(t) { return t > 1e11 ? +mais(t, anda(new Date(t))) : t }

  function traz(s) {
    ;['products', 'sales', 'moves', 'places', 'sessions', 'expenses'].forEach(function (k) {
      ;(s[k] || []).forEach(function (x) { ['createdAt', 'at', 'start', 'end'].forEach(function (c) { if (x[c]) x[c] = hora(x[c]) }) })
    })
    ;(s.days || []).forEach(function (x) { var d = new Date(x.id + 'T00:00:00'); x.id = chave(mais(d, anda(d))) })
    return s
  }

  var zerar = /[?&]zerar/.test(location.search)
  if (zerar || !localStorage.getItem('giro:v1') || localStorage.getItem('giro:demo-dia') !== chave(hoje)) {
    var x = new XMLHttpRequest(); x.open('GET', '/__demo.json', false); x.send()
    if (x.status === 200) { localStorage.setItem('giro:v1', JSON.stringify(traz(JSON.parse(x.responseText)))); localStorage.setItem('giro:demo-dia', chave(hoje)) }
  }
  if (zerar) history.replaceState(null, '', '/')
})()
