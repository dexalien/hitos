# Hitos · Pitch

**Paid by milestone. Paused by people.** Pagado por hitos. Frenado por personas.

Pagos por hitos para trabajo humano o automático en Cardano: los fondos se liberan según el calendario, y las personas pueden frenarlos cuando algo sale mal.

**Optimista a propósito.** En los programas de grants chicos el cuello de botella es aprobar cada pago, no el fraude. Por eso los pagos salen solos, y el comité se ocupa de las excepciones.

[English](pitch.md) · [Modelo de negocio](business-model.es.md) · [App en vivo](https://hitos-ten.vercel.app) · [README](../README.md)

## El problema

Pagar por hitos es la norma, pero los programas chicos no tienen una herramienta para hacerlo.

| | | |
|---|---|---|
| **457 M ₳** | Tesorería de Cardano, desde feb. 2026 | 30 retiros aprobados, todos pagados por hitos con contratos de la gobernanza de la tesorería. |
| **Más de 2.000** | Propuestas financiadas por Catalyst | Todas pagadas en tramos. Su piloto 2026 ata el 60 % de cada grant a la entrega y la adopción. |
| **A mano** | Todos los demás | Los programas chicos y las DAOs siguen los hitos en planillas. Cuando un equipo desaparece, recuperar la plata depende de la confianza. |

## Para quién construimos

*Persona ilustrativa, basada en cómo pagan hoy Catalyst y los programas de grants de la comunidad.*

Lucía coordina un programa de grants de 500.000 ₳ para 20 equipos.

- **Hoy.** Controla los entregables en una planilla, envía cada tramo a mano y persigue a los equipos que dejan de responder. La plata ya enviada no vuelve.
- **Con Hitos.** Bloquea el presupuesto una vez. Los tramos se liberan en sus fechas. Si un equipo se frena, dos de sus tres revisores pausan el grant y el saldo vuelve al programa.

## Cómo funciona Hitos

| Paso | Qué pasa |
|---|---|
| 1 · Bloquear | El financista bloquea el presupuesto una vez, con fecha y monto por hito. |
| 2 · Liberar | El ejecutor cobra cada hito cuando pasa su fecha. Sin aprobación. |
| 3 · Pausar | 2 de 3 miembros del comité congelan el acuerdo antes del próximo pago. |
| 4 · Resolver | El comité lo reanuda, o devuelve lo que queda al financista. |

Después del vencimiento, el financista puede recuperar lo que quede. El freno general solo detiene los cobros: el reembolso y el vencimiento siempre funcionan, así que los fondos nunca quedan trabados.

También en vivo en preprod: aprobación opcional por hito, del financista o del comité, para programas que quieren dar el visto bueno a cada tramo. El comité conjunto (un revisor por cada parte más uno neutral) es una configuración que la app ya sugiere.

## Personas o ejecutores automáticos

Cualquier ejecutor queda dentro del contrato. Un script, un bot o un agente de IA quedan limitados igual.

- **El acuerdo es la política.** Cuánto, cuándo y a quién queda fijado on-chain.
- **El ejecutor trabaja solo.** Cobra cada hito en el momento en que vence.
- **El contrato dice que no.** Cuando el comité pausa, el ejecutor lo intenta igual y el validador lo rechaza.
- **Las personas supervisan.** El comité reanuda, y el ejecutor cobra el resto.

El freno no depende de que el ejecutor se porte bien. Hay una corrida real en preprod, con un acuerdo del agente todavía abierto y pausado: se puede repetir en la [app](https://hitos-ten.vercel.app/app) con **▶ Story**.

## Por qué confiar

- **Hecho con las herramientas oficiales del hackathon.** cardano-init y ContractsLibrary: el comité 2 de 3 usa `members_signed` del smart wallet, y un freno general lee `pause_protocol` de Settings.
- **Probado.** 87 tests on-chain propios, 14 de ellos tests de propiedades sobre casos aleatorios, y una corrida de punta a punta de todas las ramas en una devnet, modo aprobación incluido.
- **En vivo en preprod.** Cada acción ya corrió on-chain, desde scripts y desde la app. Dos de nosotros co-firmamos una [pausa real](https://preprod.cardanoscan.io/transaction/9e2b59fa4af1240b9aa020c89bf308890afab37aab19cda21a765f6145f1ef19), cada uno desde su propia billetera de navegador. Todas las transacciones están en el [README](../README.md#the-record-on-chain).
- **Ataques mapeados.** Doble satisfacción, UTxOs falsos, manipulación de tiempo, pago a quien no corresponde: cada uno tiene su defensa y su test.

## Tamaño del mercado

Los tres miden valor pagado por hitos en Cardano, no nuestros ingresos.

| | | |
|---|---|---|
| TAM | 457 M ₳ (≈ USD 59 M) | Retiros aprobados por la tesorería de Cardano desde feb. 2026, todos por hitos, más los programas de grants y DAOs que financia. Otras cadenas son potencial extra y no se cuentan. |
| SAM | 331,5 M ₳ | Pedidos por 69 propuestas de vendors en el presupuesto 2026 de Intersect, pagados por hitos, más los programas de la comunidad que lo reparten en grants chicos. |
| SOM | 31,6 M ₳ a través de Hitos en el año 3 | 15 M ₳ de 25 programas y el 5 % del flujo de vendors, cerca del 7 % del TAM. Son 750 acuerdos y los USD 97.500 de ingresos del año 3. |

1 ₳ ≈ USD 0,13.

## Usuarios y casos de uso

Un contrato, tres roles:

- **Financista · paga.** Bloquea el presupuesto una vez y recupera lo que no se ganó.
- **Ejecutor · cobra.** Un equipo, un freelancer o un agente automático. Cobra cada hito en su fecha.
- **Comité · protege.** Tres revisores; dos pueden pausar, reanudar o reembolsar.

| Cliente | Caso de uso | Cuándo |
|---|---|---|
| Programas de grants y fondos del ecosistema | 20 grants con 3 hitos cada uno. Si un equipo se frena, se pausa y el saldo vuelve al programa. | Ahora |
| DAOs que contratan proveedores | Un estudio de desarrollo cobra en 4 hitos, con miembros de la DAO como comité. | Ahora |
| Plataformas que pagan a agentes automáticos | Un agente cobra por entrega semanal. Las personas pueden frenarlo, y el contrato lo hace cumplir. | Ahora |
| Vendors de la tesorería, después empresas | Acuerdos autoservicio para retiros chicos; más adelante rieles fiat para freelancers y agencias. | Siguiente, después roadmap |

## Alternativas

| Opción | Pensada para | Lo que le falta |
|---|---|---|
| Revisión y transferencias manuales | Cualquier programa | Lento, poco transparente, consume horas del equipo |
| SundaeSwap treasury contracts | Retiros de la tesorería de Cardano | Atado a la gobernanza; no es autoservicio para un programa chico |
| Questbook | Programas de grants en cadenas EVM | Una multisig aprueba cada hito a mano |
| Sablier streams | Vesting y grants en cadenas EVM | Solo el financista puede cancelar; no hay comité neutral |
| Escrow Web2 (Escrow.com, Upwork) | Freelancing en fiat | Custodial, centrado en fiat, comisiones de plataforma |
| **Hitos** | Programas de grants, DAOs, agentes de IA | Autoservicio, no custodial, con freno del comité |

## Modelo de negocio

Contrato open source, servicios pagos alrededor. Cobramos por las personas y la operación, no por el código. Detalle en el [modelo de negocio](business-model.es.md).

| Servicio | Precio | Qué es |
|---|---|---|
| Comité como servicio | USD 50 por acuerdo | Revisores verificados que firman pausa, reanudación y reembolso, más USD 150 fijos por cada disputa que resuelven, sin importar el monto. Se les paga por su tiempo, nunca por el resultado |
| Dashboard y soporte | USD 200 por mes | Para quien maneja muchos acuerdos: DAOs, programas de grants, plataformas de agentes |
| Autoservicio | USD 0 | El contrato es open source: cualquiera lo usa con su propio comité |

Los precios de los servicios se fijan en USD y se cobran en ADA o stablecoins. Son hipótesis, a validar con un piloto. Un fee on-chain queda como posible opción futura y no está en estos números.

## Camino a la rentabilidad (ilustrativo)

Cubre los costos de operación desde el año 1, solo con servicios. No cuenta el tiempo de los fundadores.

| Año | Resultado | Cómo |
|---|---|---|
| 1 · Servicios | +USD 18.500 | USD 19.500 de ingresos (150 acuerdos × 50 + 5 planes × 200 × 12) menos USD 1.000 de costos de operación |
| 2 · Más programas | +USD 48.500 | USD 58.500 de ingresos (450 acuerdos × 50 + 15 planes × 200 × 12) menos USD 10.000 de costos |
| 3 · Vendors de la tesorería | +USD 67.500 | USD 97.500 de ingresos (750 acuerdos, incluidos vendors de la tesorería, × 50 + 25 planes × 200 × 12) menos USD 30.000 de costos |

Punto de equilibrio: un plan de dashboard o 20 acuerdos cubren hosting y datos de la cadena. Un solo contrato sirve a todos los acuerdos, así que cada uno nuevo cuesta solo su transacción: unos 0,39 ₳ (≈ USD 0,05), medido en preprod. No se cuentan los fees de disputa.

## Camino a mainnet

| Ahora | Siguiente | Después | Más adelante |
|---|---|---|---|
| Funcionando en preprod: contrato, app, co-firma del comité, un ejecutor automático, aprobación opcional por hito y un SDK para plataformas | Auditoría: revisión externa del validador antes de fondos reales | Piloto pago: un programa de grants en mainnet, con comité conjunto | Infraestructura: stablecoins, wrapper legal para empresas y el SDK en npm |

**Nuestro pedido:** apoyo para llegar a mainnet, que financie la auditoría y un lanzamiento con montos chicos, y un programa de grants para un piloto pago.

## Fuentes

CryptoSlate, 16 de octubre de 2026 (30 retiros de la tesorería, 457,4 M ₳) · projectcatalyst.io, piloto 2026 de Catalyst (más de 2.000 propuestas; pago 40/40/20) · Cardano Foundation, publicación sobre su voto en el presupuesto 2026 de Intersect (69 propuestas, 331,5 M ₳) · SundaeSwap treasury-contracts (`vendor.ak`) · arbitrum.foundation/grants (Questbook) · sablier.com.
