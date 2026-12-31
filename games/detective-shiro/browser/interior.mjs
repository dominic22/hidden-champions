// A cutaway set: the back wall, fittings and floor stay fixed behind the moving sprites.
export function paintRoom(canvas, room, art) {
  canvas.width = 1040
  canvas.height = 720
  const c = canvas.getContext('2d')
  c.translate(520, 440)
  const { accent, title } = room
  const down = room.sites.some(s => s.id === 'downstairs')
  const up = room.sites.some(s => s.id === 'upstairs')
  const rect = (x, y, w, h, color) => {
    c.fillStyle = color
    c.fillRect(x, y, w, h)
  }
  const picture = (name, x, y, w) => {
    const image = art[name]
    const h = w * image.height / image.width
    c.drawImage(image, x - w / 2, y - h, w, h)
  }
  const label = (text, y, size, color) => {
    c.fillStyle = color
    c.font = `${size}px Kalam, serif`
    c.textAlign = 'center'
    c.fillText(text, 0, y)
  }
  const wood = (x, y, w, h) => {
    rect(x, y, w, h, '#371e1a')
    rect(x + 2, y + 2, w - 4, h - 5, '#73412a')
    rect(x + 3, y + 2, w - 6, 2, '#ca8553')
    rect(x + 3, y + h - 6, w - 6, 3, '#4c241b')
  }
  const panel = (x, y, w, h) => {
    rect(x - 7, y - 7, w + 14, h + 14, '#391f19')
    rect(x - 4, y - 4, w + 8, h + 8, '#b87946')
    rect(x, y, w, h, accent)
  }

  // Plank floor, side beams, woven rug and stepping-down threshold.
  rect(-496, -420, 992, 682, '#301a18')
  for (let i = 0; i < 16; i++) {
    const y = -154 + 25 * i
    rect(-470, y, 940, 24, ['#ac643c', '#c4824b', '#ba7246'][i % 3])
    rect(-470, y, 940, 2, '#e6a864')
    for (let j = 0; j < 4; j++) rect(-461 + (i * 113) % 229 + j * 230, y, 2, 24, '#562b20aa')
  }
  rect(-305, -77, 610, 220, '#42251e88')
  rect(-305, -82, 610, 220, accent)
  c.strokeStyle = '#ffe4a988'
  c.lineWidth = 3
  c.strokeRect(-296, -73, 592, 202)
  c.setLineDash([4, 6])
  c.strokeRect(-289, -66, 578, 188)
  c.setLineDash([])
  for (let y = -78; y < 138; y += 5) rect(-301, y, 602, 1, '#ffedb914')
  for (const x of [-487, 458]) wood(x, -420, 29, 674)
  wood(-488, 230, 976, 26)
  for (let i = 0; i < 3; i++) wood(-106 - i * 9, 218 + i * 16, 212 + i * 18, 21)
  rect(-95, 168, 190, 55, '#512c21')
  label(down ? '↓  Downstairs' : '↓  Outside', 206, 28, '#ffe5b5')

  rect(-458, -407, 916, 268, '#c58c58')
  for (let x = -452; x < 458; x += 32) rect(x, -399, 3, 256, '#723e3077')
  wood(-467, -418, 934, 25)
  wood(-467, -174, 934, 36)
  for (const x of [-216, 192]) wood(x, -406, 24, 280)
  panel(-172, -374, 344, 185)
  c.drawImage(art.sky, 523, 75, 490, 265, -172, -374, 344, 185)
  for (let x = -129; x < 172; x += 43) rect(x, -374, 5, 185, '#4a2c21')
  for (const y of [-335, -235]) rect(-172, y, 344, 6, '#4a2c21')
  for (let x = -152; x < 170; x += 43) {
    c.fillStyle = '#ffdf8d24'
    c.beginPath()
    c.moveTo(x, -139)
    c.lineTo(x + 38, -139)
    c.lineTo(x - 120, 229)
    c.lineTo(x - 188, 229)
    c.fill()
  }

  for (const x of [-409, 239]) {
    if (up && x < 0) continue
    rect(x, -365, 170, 211, '#45271f')
    for (let y = -316; y <= -160; y += 52) {
      wood(x, y, 170, 10)
      if (room.art === 'bakery') {
        for (let i = 0; i < 3; i++) picture('bread-crate', x + 30 + i * 54, y, 54)
      } else if (['tea-shop', 'tofu-shop', 'general-store'].includes(room.art)) {
        for (let i = 0; i < 5; i++) {
          const left = x + 12 + i * 31
          rect(left, y - 32, 21, 32, i % 2 ? '#948863' : '#94512e')
          rect(left + 3, y - 37, 15, 6, '#dfb870')
          rect(left, y - 23, 21, 11, '#f4d198')
          rect(left + 9, y - 21, 3, 7, accent)
        }
      } else {
        for (let i = 0; i < 13; i++) {
          const h = 22 + Math.floor(16 * Math.abs(Math.cos(i * 6.7 + y)))
          const left = x + 8 + 12 * i
          rect(left, y - h, 11, h, ['#88503f', '#527372', accent, '#b78a51'][(i + y + 400) % 4])
          rect(left, y - 9, 10, 2, '#fae1a1')
        }
      }
    }
  }

  switch (room.art) {
    case 'cloudwatch':
      picture('shopkeeper', 322, -104, 112)
      break
    case 'archive':
      panel(-172, -374, 344, 185)
      rect(-163, -365, 326, 167, '#f0d4a2')
      picture('machiya', -106, -258, 66)
      picture('treehouse', -23, -225, 94)
      picture('clock-tower', 82, -250, 68)
      picture('fountain', 105, -201, 56)
      break
    case 'signals':
      for (const x of [-111, 0, 111]) {
        picture('lantern-festival', x, -195, 79)
        picture('lantern-flower', 334 + x * .5, -138, 47)
      }
      break
    case 'observatory':
      panel(-172, -374, 344, 185)
      rect(-172, -374, 344, 185, '#232845')
      for (let i = 0; i < 48; i++) rect(-165 + i * 91 % 326, -370 + i * 59 % 172, 3, 3, '#ffe7a5')
      c.fillStyle = '#fff2bd'
      c.beginPath()
      c.arc(55, -276, 47, 0, Math.PI * 2)
      c.fill()
      picture('cloud', -64, -175, 200)
      break
    case 'rooftop':
      // The open terrace looks back west over the town, above the cloud line.
      c.save()
      c.beginPath()
      c.rect(-496, -420, 992, 340)
      c.clip()
      c.drawImage(art.sky, -496, -420, 992, 334)
      picture('cloud', -305, -151, 460)
      picture('cloud', 262, -152, 446)
      for (const [i, name] of ['machiya', 'tea-shop', 'bakery', 'treehouse', 'shrine', 'clock-tower', 'school'].entries()) {
        picture(name, -402 + i * 133, -124, name === 'clock-tower' ? 130 : 168)
      }
      rect(-496, -150, 992, 66, '#af6921')
      for (let i = 0; i < 3; i++) wood(-496, -153 + i * 22, 992, 23)
      for (let i = 0; i < 6; i++) picture('rope-rail', -415 + i * 166, -109, 194)
      picture('bush', -363, -84, 200)
      c.restore()
      picture('hydrangea-pot', -315, -60, 96)
      break
    case 'school':
      panel(-172, -374, 344, 185)
      label('Geography', -302, 34, '#fff4d6')
      label('Where are we now?', -250, 25, '#ffe8a1')
      break
    case 'shrine':
      picture('torii', 0, -155, 300)
      for (const x of [-278, 278]) picture('stone-lantern', x, -128, 100)
      break
    case 'bakery': picture('noren-bread', -307, -235, 185); break
    case 'treehouse': picture('notice-board', -320, -141, 220); break
    case 'machiya': picture('crate', -300, -136, 171); break
    case 'tea-shop': picture('shop-awning', 0, -290, 371); break
    case 'general-store': picture('shopkeeper', -320, -125, 109); break
    case 'tofu-shop':
      for (const x of [-349, -265]) picture('barrel', x, -122, 91)
      break
  }
  if (up) {
    // The ten treads line up with Shiro's five walking cycles during a climb.
    rect(-417, -373, 194, 245, '#251b1d')
    for (let i = 0; i < 10; i++) {
      const x = -386 - i * 3
      const y = -270 + i * 27
      const w = 132 + i * 6
      wood(x, y, w, 28)
      rect(x, y, w, 10, '#da985e')
      rect(x, y + 9, w, 2, '#f3ca89')
    }
    for (const side of [-1, 1]) {
      c.save()
      c.translate(-320 + side * 70, -277)
      c.rotate(-side * .11)
      wood(-8, -38, 16, 321)
      c.restore()
      wood(-326 + side * 99, -65, 13, 67)
    }
    panel(-400, -365, 160, 43)
    c.save()
    c.translate(-320, 0)
    label('↑  Upstairs', -334, 25, '#fff2c6')
    c.restore()
  }
  panel(-146, -418, 292, 43)
  label(title, -388, 23, '#fff3ce')
  for (const x of room.art === 'rooftop' ? [] : [-198, 198]) {
    picture('lantern-flower', x, -261, 61)
    const halo = c.createRadialGradient(x, -338, 0, x, -338, 170)
    halo.addColorStop(0, '#ffe39993')
    halo.addColorStop(1, '#ffaf4000')
    rect(x - 170, -508, 340, 340, halo)
  }
  // Wooden grain and soft edge shade are baked only when entering a room.
  for (let i = 0; i < 3900; i++) {
    const x = Math.sin(i * 458.21) * 425
    const y = Math.cos(i * 1.73) * 189 + 44
    rect(x, y, 4 + i % 21, .9, i % 2 ? '#fff7b81c' : '#200c1324')
  }
  if (room.props[0].tabletop) {
    wood(145, -60, 17, 60)
    wood(238, -60, 17, 60)
    wood(130, -99, 140, 51)
    rect(135, -95, 130, 31, '#af7444')
  }
  const shade = c.createRadialGradient(0, -120, 145, 0, -120, 620)
  shade.addColorStop(0, '#41101a00')
  shade.addColorStop(1, '#1d0e18aa')
  rect(-496, -420, 992, 682, shade)
}

export function towerClock(c, minutes) {
  c.save()
  c.translate(0, -279)
  c.beginPath()
  c.arc(0, 0, 85, 0, Math.PI * 2)
  c.fillStyle = '#ffe7b2'
  c.fill()
  c.lineWidth = 9
  c.strokeStyle = '#512d20'
  c.stroke()
  c.lineWidth = 2
  c.strokeStyle = '#d9a45d'
  c.stroke()
  c.fillStyle = '#462921'
  c.font = 'bold 18px Georgia, serif'
  c.textAlign = 'center'
  for (let i = 1; i <= 12; i++) {
    const a = i * Math.PI / 6
    c.fillText(i, Math.sin(a) * 65, 6 - Math.cos(a) * 65)
  }
  c.rotate(minutes * Math.PI / 360)
  c.fillRect(-4, -39, 8, 47)
  c.rotate(minutes * Math.PI * 11 / 360)
  c.fillRect(-2, -56, 4, 67)
  c.restore()
}
