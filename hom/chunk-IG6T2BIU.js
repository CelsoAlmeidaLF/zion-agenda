var d=(n,t,o)=>n.filter(e=>e.clienteId===t&&e.data===o).sort((e,i)=>e.inicio-i.inicio),r=(n,t,o)=>d(n,t,o).filter(e=>!e.fechamentoId&&e.status!=="cancelado");export{d as a,r as b};
