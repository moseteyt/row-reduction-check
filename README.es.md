# row-reduction-check

Pega una reducción de matrices (eliminación de Gauss) hecha a mano y mira el primer paso que está mal, y en qué número. Para profesores que corrigen y para alumnos que se comprueban.

[English](README.md) · **Español**

**Úsalo: https://moseteyt.github.io/row-reduction-check/**

![Una reducción con un número mal en el paso 2, marcado en rojo](docs/screenshot-es.png)

## Por qué

Es una petición antigua de profesores: [un programa para comprobar los pasos de una reducción por filas](https://matheducators.stackexchange.com/questions/17083/can-anyone-recommend-good-software-for-verifying-row-reduction-steps). Hay muchas calculadoras que reducen la matriz a *su* manera, pero el camino del alumno es otro, y compararlos no dice dónde se equivocó. Al escribir esto (diciembre de 2026) no se encontró ninguna herramienta libre que compruebe los pasos que alguien ya ha escrito.

## Uso

Escribe las matrices en orden, con una línea en blanco entre ellas. Las operaciones son opcionales.

```
1 2 3 4
2 5 7 9

1 2 3 4
0 1 2 1

1 0 -1 2
0 1 2 1
```

Respuesta:

> **El primer paso mal es el 1.** La fila 2 parece F2 → F2 − 2F1, salvo aquí: en la columna 3 debería haber 1.
>
> Paso 2: bien. Lo que se hizo: F1 → F1 − 2F2.

- **Cada paso se juzga por separado**, desde la matriz que escribió el alumno. Un despiste al principio no pone en rojo todo lo demás.
- **Con la operación escrita** (`F2 -> F2 - 3F1`, `F1 <-> F3`, `1/2 F2`, o con R en vez de F) también avisa cuando los números están bien pero la operación no es esa.
- **Se da cuenta si desaparece una ecuación**, como al cambiar dos filas a la vez, cada una por la suma de las dos.
- Se pueden pegar fracciones, decimales, barras y matrices en LaTeX. Las cuentas son exactas.

## Límites

- **En una matriz cuadrada sin columna de resultados, o con dos columnas, a casi cualquier número se llega** con alguna operación. Esos pasos nunca se dan por malos solo por eso: si parecen un despiste, la página dice «míralo». Escribe la operación y no hay duda.
- Sin la operación, el número culpable es una suposición: la operación más sencilla que explica el resto de la fila. En 392 reducciones al azar con un número cambiado señaló el correcto en 389 (`node --test tests/*.test.mjs` lo repite). Con varios despistes en una fila solo dice que la fila está mal.
- Los decimales redondeados cuentan como error: 0,33 no es 1/3.
- No lee fotos ni letra a mano, y no pone nota.
- Hasta 12 × 16, y 60 matrices de una vez. Solo números, sin letras ni parámetros.

## Privacidad

Es una página sin servidor: lo que escribes no se envía ni se guarda, y las propias reglas de la página le prohíben conectarse a ningún sitio.

## Desarrollo

Sin dependencias. `node --test tests/*.test.mjs` para las cuentas; `tests/browser.mjs` usa la página en Chromium, Firefox y WebKit (necesita `playwright`). Para probarla: `python3 -m http.server -d site`.

## Licencia

[MIT](LICENSE)
