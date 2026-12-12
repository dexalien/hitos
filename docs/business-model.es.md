# Hitos · Modelo de negocio

**Paid by milestone. Paused by people.**

[English](business-model.md) · [Pitch](pitch.es.md) · [App en vivo](https://hitos-ten.vercel.app) · [README](../README.md)

## Resumen ejecutivo

Hitos libera pagos por hitos de forma automática en Cardano y deja que un comité de personas los frene cuando algo sale mal. Sirve para trabajo humano y para agentes de IA. El contrato es open source; el negocio son los servicios alrededor de él. Los costos de operación se cubren desde el primer año, y la escala llega con un fee on-chain sobre los fondos que pasan por el contrato.

| | |
|---|---|
| **+USD 18.500** | Resultado del año 1, solo con servicios |
| **1 plan** | Punto de equilibrio sobre costos de operación (o 20 acuerdos) |
| **+USD 88.000** | Resultado del año 3, con fee on-chain |
| **457 M ₳** | Aprobados por la tesorería de Cardano desde feb. 2026, pagados por hitos |

Meta de largo plazo: ser la infraestructura sobre la que otros pagan por hitos. Las cifras marcadas como hipótesis (H) se validarán con un programa piloto; el resto tiene fuente citada al final.

## 1 · Mercado, usuarios y casos de uso

Pagar por hitos ya es la regla en Cardano: lo que falta es una herramienta para los programas chicos. Paga el financista, que pone los fondos y asume el riesgo.

### Tamaño del mercado

| Tamaño | Qué mide |
|---|---|
| TAM · USD 4.800 M de ingresos (2026) | Servicios de escrow digital en el mundo: dinero retenido hasta que se entrega el trabajo. Alcanzable cuando lleguen stablecoins y un marco legal. |
| SAM · 457 M ₳ (≈ USD 59 M) pagados por hitos | 30 retiros aprobados por la tesorería de Cardano desde febrero de 2026, más programas de grants y DAOs que ya pagan en tramos. Catalyst financió más de 2.000 propuestas, todas por hitos. |
| SOM · 31,6 M ₳ a través de Hitos en el año 3 | Cerca del 7 % del flujo actual de la tesorería: 15 M ₳ de programas y el 5 % de los vendors. Es la base de los ≈ USD 118.000 de ingresos del año 3. |

El TAM es ingreso de un mercado; el SAM y el SOM son valor pagado por hitos. Catalyst no tuvo rondas regulares en 2026: su piloto 2026 (12 equipos) paga 40 % al inicio y 60 % según entrega y adopción.

### Usuarios: un contrato, tres roles

| Rol | Qué hace |
|---|---|
| Financista · paga | Bloquea el presupuesto una vez y recupera lo que no se ganó. Es nuestro cliente. |
| Ejecutor · cobra | Un equipo, un freelancer o un agente de IA. Cobra cada hito en su fecha, sin pedir permiso. |
| Comité · protege | Tres revisores; dos pueden pausar, reanudar o devolver al financista. Lo ofrecemos como servicio a quien no tiene uno. |

### Clientes y casos de uso

| Prioridad | Cliente | Caso de uso |
|---|---|---|
| Ahora | Programas de grants y fondos del ecosistema | 20 grants con 3 hitos cada uno. Si un equipo se frena, se pausa y el saldo vuelve al programa. |
| Ahora | DAOs que contratan proveedores | Un estudio de desarrollo cobra en 4 hitos, con miembros de la DAO como comité. |
| Diferencial | Plataformas que contratan agentes de IA | Un agente cobra por entrega semanal. Probado de punta a punta desde la app: el comité pausó, el validador rechazó el cobro del agente, y al reanudar cobró solo. |
| Siguiente | Vendors de la tesorería | Acuerdos autoservicio para retiros chicos, sin pasar por la gobernanza de la tesorería. |
| Roadmap | Empresas tradicionales | Freelancers y agencias, con rieles fiat y un marco legal. |

**Cliente tipo (ilustrativo):** Lucía coordina un programa de grants de 500.000 ₳ para 20 equipos. Hoy controla entregables en una planilla y envía cada pago a mano. Con Hitos bloquea el presupuesto una vez, los tramos se liberan en sus fechas y, si un equipo se detiene, dos de sus tres revisores pausan el acuerdo y el saldo vuelve al programa.

## 2 · Precios

Los servicios se fijan en USD y se cobran en ADA o stablecoin: los costos son en dólares, y así la rentabilidad no depende del precio del ADA (USD 0,25 en octubre, 0,13 en diciembre de 2026).

| Servicio | Precio | Qué incluye |
|---|---|---|
| Comité como servicio | USD 50 por acuerdo (H) | Árbitros verificados que firman pausa, reanudación y reembolso. Más 2 % del monto en disputa cuando resuelven una, que va sobre todo a los árbitros. |
| Dashboard con soporte | USD 200 por mes (H) | Panel multi-acuerdo, reportes para la DAO y plantillas de hitos, para quien maneja muchos acuerdos. |
| Próximo paso · fee on-chain | 0,5 % por acuerdo, en ADA | Exigido por el contrato. Requiere un validador nuevo, por eso llega después del hackathon. |

**Control de precio:** Lucía, con 20 acuerdos y el dashboard, paga unos USD 3.400 al año sobre un programa de unos USD 65.000. Es alrededor del 5 %.

## 3 · Por qué ahora y por qué nosotros

| Ventaja | Evidencia |
|---|---|
| Funciona hoy | Contrato en preprod: cada acción ya corrió on-chain, desde scripts y desde la app con una billetera de navegador, incluida una [pausa co-firmada por dos personas](https://preprod.cardanoscan.io/transaction/9e2b59fa4af1240b9aa020c89bf308890afab37aab19cda21a765f6145f1ef19). Todas las transacciones están en el [README](../README.md#the-record-on-chain). |
| Herramientas oficiales | Nacido de cardano-init; el comité 2 de 3 usa `members_signed` y el freno general usa Settings de ContractsLibrary. |
| Seguridad verificable | 30 tests on-chain propios y una corrida de punta a punta de las 8 ramas en devnet; cada ataque conocido tiene defensa y test. |
| Costo marginal casi nulo | Un mismo contrato sirve a 10 o a 10.000 acuerdos: cada acuerdo nuevo cuesta solo su transacción. |

## 4 · Camino a la rentabilidad (H)

Rentable sobre costos de operación desde el año 1; el fee on-chain y los vendors de la tesorería dan la escala.

| Año | Qué lo mueve | Ingresos | Costos | Resultado |
|---|---|---|---|---|
| 1 | Servicios: 150 acuerdos × USD 50 y 5 planes × USD 200 × 12 | USD 19.500 | USD 1.000 | +USD 18.500 |
| 2 | 450 acuerdos, 15 planes y fee de 0,5 % sobre 10 M ₳ (50.000 ₳) | USD 65.000 | USD 10.000 | +USD 55.000 |
| 3 | 750 acuerdos, 25 planes y fee sobre 15 M ₳ de programas más el 5 % de los 331,5 M ₳ de la tesorería (157.875 ₳) | ≈ USD 118.000 | USD 30.000 | ≈ +USD 88.000 |

Punto de equilibrio: 1 plan o 20 acuerdos cubren hosting y datos de la cadena. Costos: hosting, datos de la cadena (Demeter o Koios) y soporte, que crece hasta un equipo part-time. El fee se convierte a 1 ₳ ≈ USD 0,13 (diciembre de 2026). La auditoría es un costo único, financiado con apoyo para mainnet y no con ingresos. No se cuentan los fees de disputa.

## 5 · Camino a mainnet y pedido

| Ahora | Siguiente | Después | Más adelante |
|---|---|---|---|
| Preprod: contrato, app, co-firma del comité y agente de IA como ejecutor | Auditoría: revisión externa del validador antes de fondos reales | Piloto pago: un programa de grants en mainnet y validador con fee on-chain | Infraestructura: stablecoins, wrapper legal para empresas y SDK para plataformas |

**Nuestro pedido:** el apoyo de la Cardano Foundation para llevar Hitos a mainnet, que financie la auditoría y un lanzamiento con montos chicos, y un programa de grants para un piloto pago.

## 6 · Competencia y riesgos

### Panorama competitivo

| Alternativa | Pensada para | Diferencia con Hitos |
|---|---|---|
| Pagos manuales | Cualquier programa | Lento, poco transparente y consume horas del equipo. |
| SundaeSwap treasury-contracts | Retiros de la tesorería de Cardano | Paga por hitos y pausa un hito puntual, atado a la gobernanza de la tesorería. Hitos es autoservicio, pausa el acuerdo entero y admite agentes de IA: otro público. |
| Escrow Web2 (Escrow.com, Upwork) | Freelancing en fiat | Custodial, centrado en fiat y con comisiones de plataforma. |

### Riesgos y mitigación

| Riesgo | Mitigación |
|---|---|
| Volatilidad del ADA | Precios de servicios fijados en USD; en el roadmap, stablecoins (USDM, USDA). |
| Comité que se coordina para perjudicar | Lo cobrado queda cobrado; el comité solo puede frenar o devolver al financista lo que queda. Y las partes eligen el comité. |
| Freno general que deja fondos trabados | No puede: solo bloquea los cobros. El comité igual puede reembolsar y el financista recuperar al vencer, con un test para cada caso. |
| Adopción lenta de programas | Entrada por programas chicos con piloto pago; el costo marginal casi nulo permite precios bajos. |

## Fuentes

- Tesorería de Cardano, 30 retiros aprobados por 457,4 M ₳ (feb.–oct. 2026): CryptoSlate, 16 de octubre de 2026.
- Catalyst, más de 2.000 propuestas financiadas y piloto 2026 (40/40/20): projectcatalyst.io, blog del 24 de septiembre de 2026.
- Mercado de escrow digital, USD 4.760 M en 2026: Research and Markets, Digital Escrow Services Market Report 2026.
- Presupuesto 2026 de Intersect, 69 propuestas y 331,5 M ₳ pedidos: Cardano Foundation, publicación sobre su voto en el proceso de presupuesto.
- SundaeSwap treasury-contracts: github.com/SundaeSwap-finance/treasury-contracts (`validators/vendor.ak`).
- Precio del ADA: ≈ USD 0,13, diciembre de 2026.
