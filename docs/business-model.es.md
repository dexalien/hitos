# Hitos · Modelo de negocio

**Paid by milestone. Paused by people.**

[English](business-model.md) · [Pitch](pitch.es.md) · [App en vivo](https://hitos-ten.vercel.app) · [README](../README.md)

## Resumen ejecutivo

Hitos libera pagos por hitos de forma automática en Cardano y deja que un comité de personas los frene cuando algo sale mal. Sirve para trabajo humano y para ejecutores automáticos, incluidos agentes de IA. El contrato es open source; el negocio son los servicios alrededor de él. Es optimista a propósito: en los programas chicos el cuello de botella es aprobar cada pago, no el fraude, así que los pagos salen solos y el comité se ocupa de las excepciones. Los costos de operación se cubren desde el primer año.

| | |
|---|---|
| **+USD 18.500** | Resultado del año 1, solo con servicios |
| **1 plan** | Punto de equilibrio sobre costos de operación (o 20 acuerdos) |
| **+USD 67.500** | Resultado del año 3, solo con servicios |
| **457 M ₳** | Aprobados por la tesorería de Cardano desde feb. 2026, pagados por hitos |

Meta de largo plazo: ser la infraestructura sobre la que otros pagan por hitos. Las cifras marcadas como hipótesis (H) se validarán con un programa piloto; el resto tiene fuente citada al final.

## 1 · Mercado, usuarios y casos de uso

Pagar por hitos ya es la regla en Cardano: lo que falta es una herramienta para los programas chicos. Paga el financista, que pone los fondos y asume el riesgo.

### Tamaño del mercado

| Tamaño | Qué mide |
|---|---|
| TAM · 457 M ₳ (≈ USD 59 M) pagados por hitos | 30 retiros aprobados por la tesorería de Cardano desde febrero de 2026, todos por hitos, más los programas de grants y DAOs que financia. Catalyst financió más de 2.000 propuestas por tramos. Otras cadenas son potencial extra y no se cuentan. |
| SAM · 331,5 M ₳ pedidos por 69 propuestas | Presupuesto 2026 de Intersect para vendors de la tesorería, pagado por hitos, y los programas de la comunidad que lo reparten en grants chicos. |
| SOM · 31,6 M ₳ a través de Hitos en el año 3 | 15 M ₳ de 25 programas y el 5 % del flujo de vendors, cerca del 7 % del TAM. Son 750 acuerdos y los USD 97.500 de ingresos del año 3. |

Los tres miden valor pagado por hitos, no nuestros ingresos. Catalyst no tuvo rondas regulares en 2026: su piloto 2026 (12 equipos) paga 40 % al inicio y 60 % según entrega y adopción.

### Usuarios: un contrato, tres roles

| Rol | Qué hace |
|---|---|
| Financista · paga | Bloquea el presupuesto una vez y recupera lo que no se ganó. Es nuestro cliente. |
| Ejecutor · cobra | Un equipo, un freelancer o un agente automático. Cobra cada hito en su fecha, sin pedir permiso. |
| Comité · protege | Tres revisores; dos pueden pausar, reanudar o devolver al financista. Lo ofrecemos como servicio a quien no tiene uno. |

### Clientes y casos de uso

| Prioridad | Cliente | Caso de uso |
|---|---|---|
| Ahora | Programas de grants y fondos del ecosistema | 20 grants con 3 hitos cada uno. Si un equipo se frena, se pausa y el saldo vuelve al programa. |
| Ahora | DAOs que contratan proveedores | Un estudio de desarrollo cobra en 4 hitos, con miembros de la DAO como comité. |
| Ahora | Plataformas que pagan a agentes automáticos | Un agente cobra por entrega semanal. Probado de punta a punta desde la app: el comité pausó, el validador rechazó el cobro del agente, y al reanudar cobró solo. |
| Siguiente | Vendors de la tesorería | Acuerdos autoservicio para retiros chicos, sin pasar por la gobernanza de la tesorería. |
| Roadmap | Empresas tradicionales | Freelancers y agencias, con rieles fiat y un marco legal. |

**Cliente tipo (ilustrativo):** Lucía coordina un programa de grants de 500.000 ₳ para 20 equipos. Hoy controla entregables en una planilla y envía cada pago a mano. Con Hitos bloquea el presupuesto una vez, los tramos se liberan en sus fechas y, si un equipo se detiene, dos de sus tres revisores pausan el acuerdo y el saldo vuelve al programa.

## 2 · Cómo se mueve la plata

Un solo contrato sirve a todos los acuerdos. La plata entra una vez y solo puede salir a dos lugares: al ejecutor, por lo que ganó, o de vuelta al financista, por lo que no se ganó. El comité y el freno general firman y frenan, pero no mueven ADA. Hitos nunca custodia los fondos.

| Acción | Quién firma | Qué pasa con la plata |
|---|---|---|
| ① Bloquear | Financista | Deposita el presupuesto en el contrato, con monto y fecha por hito. |
| ② Cobrar | Ejecutor (persona o agente) | Retira el tramo que ya venció. Sin aprobación de nadie. |
| ③ Pausar · Reanudar | 2 de 3 del comité | No mueve ADA: congela o libera los cobros del acuerdo. |
| ④ Reembolsar | 2 de 3 del comité | Lo que queda vuelve al financista. Lo ya cobrado queda cobrado. |
| ⑤ Vencer | Financista | Después de la fecha de vencimiento, recupera lo que quede. |

El freno general (`pause_protocol` de Settings) solo bloquea los cobros: con el freno activo, el reembolso y el vencimiento siguen funcionando, así que los fondos nunca quedan trabados.

## 3 · Precios

Los servicios se fijan en USD y se cobran en ADA o stablecoin: los costos son en dólares, y así la rentabilidad no depende del precio del ADA (USD 0,25 en octubre, 0,13 en diciembre de 2026).

| Servicio | Precio | Qué incluye |
|---|---|---|
| Comité como servicio | USD 50 por acuerdo (H) | Árbitros verificados que firman pausa, reanudación y reembolso. Más USD 150 fijos por cada disputa que resuelven, sin importar el monto: se les paga por su tiempo, nunca por el resultado. |
| Dashboard con soporte | USD 200 por mes (H) | Panel multi-acuerdo, reportes para la DAO y plantillas de hitos, para quien maneja muchos acuerdos. |
| Autoservicio | USD 0 | Contrato open source: cualquiera lo usa con su propio comité. Cobramos por las personas y la operación, no por el código. |

**Control de precio:** Lucía, con 20 acuerdos y el dashboard, paga unos USD 3.400 al año sobre un programa de unos USD 65.000. Es alrededor del 5 %.

## 4 · Por qué ahora y por qué nosotros

| Ventaja | Evidencia |
|---|---|
| Funciona hoy | Contrato en preprod: cada acción ya corrió on-chain, desde scripts y desde la app con una billetera de navegador, incluida una [pausa co-firmada por dos personas](https://preprod.cardanoscan.io/transaction/9e2b59fa4af1240b9aa020c89bf308890afab37aab19cda21a765f6145f1ef19). Todas las transacciones están en el [README](../README.md#the-record-on-chain). |
| Herramientas oficiales | Nacido de cardano-init; el comité 2 de 3 usa `members_signed` y el freno general usa Settings de ContractsLibrary. |
| Seguridad verificable | 80 tests on-chain propios, 10 de ellos de propiedades, y una corrida de punta a punta de todas las ramas en devnet, modo aprobación incluido; cada ataque conocido tiene defensa y test. |
| Costo marginal casi nulo | Un mismo contrato sirve a 10 o a 10.000 acuerdos: cada acuerdo nuevo cuesta solo su transacción. |

## 5 · Camino a la rentabilidad (H)

Cubre los costos de operación desde el año 1, solo con servicios. No cuenta el tiempo de los fundadores.

| Año | Qué lo mueve | Ingresos | Costos | Resultado |
|---|---|---|---|---|
| 1 | Servicios: 150 acuerdos × USD 50 y 5 planes × USD 200 × 12 | USD 19.500 | USD 1.000 | +USD 18.500 |
| 2 | 450 acuerdos × USD 50 y 15 planes × USD 200 × 12 | USD 58.500 | USD 10.000 | +USD 48.500 |
| 3 | 750 acuerdos (incluye vendors de la tesorería) × USD 50 y 25 planes × USD 200 × 12 | USD 97.500 | USD 30.000 | +USD 67.500 |

Punto de equilibrio: 1 plan o 20 acuerdos cubren hosting y datos de la cadena. Costos: hosting, datos de la cadena (Koios o Demeter) y soporte, que crece hasta un equipo part-time. No incluye el tiempo de los fundadores. La auditoría es un costo único, financiado con apoyo para mainnet y no con ingresos. No se cuentan los fees de disputa. Un fee on-chain queda como opción futura y no está en estos números.

## 6 · Camino a mainnet y pedido

| Ahora | Siguiente | Después | Más adelante |
|---|---|---|---|
| Preprod: contrato, app, co-firma del comité, un ejecutor automático, aprobación opcional por hito y un SDK para plataformas | Auditoría: revisión externa del validador antes de fondos reales | Piloto pago: un programa de grants en mainnet, con comité conjunto | Infraestructura: stablecoins, wrapper legal para empresas y el SDK en npm |

**Nuestro pedido:** el apoyo de la Cardano Foundation para llevar Hitos a mainnet, que financie la auditoría y un lanzamiento con montos chicos, y un programa de grants para un piloto pago.

## 7 · Competencia y riesgos

### Panorama competitivo

| Alternativa | Pensada para | Diferencia con Hitos |
|---|---|---|
| Pagos manuales | Cualquier programa | Lento, poco transparente y consume horas del equipo. |
| SundaeSwap treasury-contracts | Retiros de la tesorería de Cardano | Paga por hitos y pausa un hito puntual, atado a la gobernanza de la tesorería. Hitos es autoservicio, pausa el acuerdo entero y admite ejecutores automáticos: otro público. |
| Escrow Web2 (Escrow.com, Upwork) | Freelancing en fiat | Custodial, centrado en fiat y con comisiones de plataforma. |

### Riesgos y mitigación

| Riesgo | Mitigación |
|---|---|
| Volatilidad del ADA | Precios de servicios fijados en USD; en el roadmap, stablecoins (USDM, USDA). |
| Comité que se coordina para perjudicar | Lo cobrado queda cobrado; el comité solo puede frenar o devolver al financista lo que queda. Y el comité queda escrito en el acuerdo desde que se abre. |
| Freno general que deja fondos trabados | No puede: solo bloquea los cobros. El comité igual puede reembolsar y el financista recuperar al vencer, con un test para cada caso. |
| Adopción lenta de programas | Entrada por programas chicos con piloto pago; el costo marginal casi nulo permite precios bajos. |

## Fuentes

- Tesorería de Cardano, 30 retiros aprobados por 457,4 M ₳ (feb.–oct. 2026): CryptoSlate, 16 de octubre de 2026.
- Catalyst, más de 2.000 propuestas financiadas y piloto 2026 (40/40/20): projectcatalyst.io, blog del 24 de septiembre de 2026.
- Presupuesto 2026 de Intersect, 69 propuestas y 331,5 M ₳ pedidos: Cardano Foundation, publicación sobre su voto en el proceso de presupuesto.
- SundaeSwap treasury-contracts: github.com/SundaeSwap-finance/treasury-contracts (`validators/vendor.ak`).
- Precio del ADA: ≈ USD 0,13, diciembre de 2026.
