import fs from 'node:fs'
const w = (n, d) => fs.writeFileSync(`src/mocks/${n}.json`, JSON.stringify(d, null, 1))
w('user', { email: 'zakrimal@siapmasak.id', password: 'demo1234', name: 'Pak Zakrimal', role: 'Pemilik usaha' })
const menus = [
  ['m1','Rendang Daging',18000,11000,34,'daging'],['m2','Ayam Pop',16000,9000,30,'ayam'],
  ['m3','Gulai Ikan Kakap',20000,13000,18,'ikan'],['m4','Dendeng Balado',19000,12000,20,'daging'],
  ['m5','Ayam Bakar',16000,9000,26,'ayam'],['m6','Telur Balado',8000,4000,24,'telur'],
].map(([id,name,price,cost,base,category]) => ({ id,name,price,cost,base,category,active:true }))
menus.push({ id:'m7',name:'Gulai Tunjang',price:22000,cost:15000,base:12,category:'daging',active:false })
w('menus', menus.map(({base,...m}) => m))
const branches = [
  ['c1','Cabang Pusat','PST','Jl. Merdeka No. 12','Bu Rina','21:00',1.2],
  ['c2','Cabang Pasar Raya','PSR','Jl. Pasar Raya No. 8','Pak Dedi','20:00',1.0],
  ['c3','Cabang Kampus','KMP','Jl. Kampus Barat No. 3','Bu Sari','21:00',0.9],
  ['c4','Cabang Stasiun','STS','Jl. Stasiun No. 21','Pak Andi','22:00',0.75],
].map(([id,name,code,address,manager,closing,scale]) => ({ id,name,code,address,manager,closing,scale,active:true }))
w('branches', branches.map(({scale,...b}) => b))
let s = 7; const rnd = () => (s = (s * 48271) % 2147483647) / 2147483647
const reports = []
for (let ago = 34; ago >= 0; ago--) for (const b of branches) {
  if (ago === 0 && b.id === 'c4') continue // one branch has not reported today
  reports.push({ branchId: b.id, daysAgo: ago, items: menus.filter(m => m.active).map(m => {
    const cooked = Math.round(m.base * b.scale * (0.9 + rnd() * 0.25))
    const leftover = Math.round(cooked * rnd() * 0.16)
    return { menuId: m.id, cooked, sold: cooked - leftover, leftover, price: m.price, cost: m.cost }
  }) })
}
fs.writeFileSync('src/mocks/reports.json', JSON.stringify(reports))
