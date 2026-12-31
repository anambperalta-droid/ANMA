FOTOS DE /lab
=============

De donde salen
--------------
Las tres son de Pexels (pexels.com), banco gratuito. Licencia leida el
30/12/2026 en https://www.pexels.com/license/ :

  - Uso comercial permitido, sin cargo.
  - Atribucion NO requerida ("Attribution is not required").
  - Prohibido: venderlas sin modificar, redistribuirlas en otro banco,
    usarlas como marca / logo / nombre comercial, dar a entender que la
    persona que aparece respalda el producto, y mostrar personas
    identificables de forma ofensiva.

Por eso NINGUNA de estas fotos lleva epigrafe que las presente como
clientes de ANMA ni como testimonios. Son ambiente, nada mas. Si alguna
vez se les pone un texto al lado, que no diga ni sugiera que esa persona
usa ANMA: seria inventar un testimonio y ademas rompe la licencia.

Usadas en /lab y /lab-v2:

  negocio-taller.webp   pexels 7289742   1200x800   taller de indumentaria
  negocio-pedido.webp   pexels 7857532    660x660   caja + planilla + notebook
  negocio-envio.webp    pexels 6347517    660x660   cerrando una caja de ropa

Solo en /lab-v2 (el redisenio con header fotografico):

  hero-negocio.webp     pexels 36730468  1920x1080  duenia de una tienda de
                        ropa sonriendo, una mano en la notebook y el telefono
                        al oido, entre los percheros de su local.
  negocio-anotando.webp pexels 5973960   1200x900   el duenio de un taller de
                        carpinteria anota en un papel con la notebook al
                        lado, entre las herramientas de su banco.

                        Esta foto cambio cuatro veces el 31/12 y cada vuelta
                        agrego una condicion:
                          7857531  mujer anotando        -> se leia muy joven
                          6621020  taller de impresion   -> edad ok, pero
                                   salia serio y duro
                          7175989  tostadero de cafe     -> mas lindo, pero
                                   POSANDO, mirando a camara
                          7679692  local de ropa         -> trabajando, pero
                                   gorro naranja (color ajeno a la paleta) y
                                   otra vez indumentaria, que ya esta en el
                                   header y en las otras dos fotos
                          5973960  taller de carpinteria -> la actual

                        Las cuatro condiciones que quedaron, para no volver a
                        perder ninguna: TRABAJANDO (no posando ni mirando a
                        camara), ropa sin colores fuera de la paleta de ANMA,
                        un rubro que NO sea indumentaria (el header y las
                        otras dos fotos ya son de ropa) y que el lugar se
                        reconozca como un negocio.

                        Como buscar: por accion y lugar ("writing notes
                        laptop workshop"), nunca por edad ni por adjetivos de
                        aspecto. "Handsome" y "smiling" devuelven retratos
                        posados; la edad salta de 30 a 60 sin escala.

Originales: https://www.pexels.com/photo/<id>/   (el id es el numero de arriba)

Sobre la del header
-------------------
Se buscaron tres cosas juntas y hubo que descartar bastante: persona
CONTENTA + usando una LAPTOP + en un NEGOCIO. Lo habitual en los bancos es
dos de tres: sonrien pero estan en una casa o un cafe, o estan en un local
pero serios, o tienen la laptop cerrada en la mano. 36730468 es de las pocas
con las tres.

La persona esta a la derecha del encuadre a proposito: el texto del hero se
apoya a la izquierda y el velo violeta se degrada en diagonal, asi ella
sigue reconociendose. Si se cambia por una foto con la persona centrada o a
la izquierda, hay que dar vuelta el degradado de .hero-velo y .hero-tinte, y
volver a medir el contraste (ver mas abajo).

Contraste medido sobre esta foto (peor pixel de cada bloque, componiendo la
foto con el degradado y sin contar el blur, que solo empareja):
  titular blanco  11.0   (minimo AA para texto grande: 3.0)
  parrafo         8.2    (minimo AA: 4.5)
  etiqueta/sello  11.0   (minimo AA: 4.5)

Por que estas y no otras
------------------------
Se descartaron dos que funcionaban bien de composicion:
  - una boutique con carteles de 50% OFF: ANMA LAB no es una promo de
    descuentos, y el cartel decia justo lo contrario.
  - cajas con papel picado rosa: el rosa es la marca de ANMA Regalos, no
    la de Hub, y se leia como la app equivocada.
Las tres elegidas comparten luz calida, carton kraft y tonos neutros, que
es lo unico que convive con el crema #F5EFE4 sin pelearse con el violeta.

Como rehacerlas
---------------
Se bajo el original a w=1600 y se recorto con sharp, fit cover y
position 'attention' (sharp elige la zona con mas detalle), calidad 76:

  https://images.pexels.com/photos/<id>/pexels-photo-<id>.jpeg?auto=compress&cs=tinysrgb&w=1600

Si cambias una foto, respeta la proporcion: la grande es 3:2 y las dos
chicas son 1:1. El CSS de .fotos no las fuerza, saca el alto de los
atributos width/height del <img>, asi que una proporcion distinta mueve
el layout al cargar.
