export const site=lang=>{
 const es=lang==='es'
 const b=(en,esText)=>es?esText:en
 const errors={
  size:b('Choose a video up to 60 MiB.','Elige un vídeo de hasta 60 MiB.'),
  long:b('Use a clip up to ten minutes long.','Usa un vídeo de hasta diez minutos.'),
  type:b('Use an MP4 or WebM file.','Usa un archivo MP4 o WebM.'),
  file:b('Choose a nonempty subtitle file up to 1 MiB.','Elige un archivo de subtítulos con contenido y de hasta 1 MiB.'),
  codec:b('The browser could not play this file. Try H.264 in an MP4.','El navegador no pudo reproducir el archivo. Prueba con vídeo H.264 en MP4.'),
  many:b('Split the track into clips of up to 160 captions.','Divide la pista en fragmentos de hasta 160 subtítulos.'),
  dimensions:b('Use a video up to 4K, with an aspect ratio between 1:4 and 4:1.','Usa un vídeo de hasta 4K con proporción entre 1:4 y 4:1.'),
  change:b('The video changes resolution. Export it at a fixed size first.','La resolución cambia durante el vídeo. Expórtalo con un tamaño fijo.'),
  past:b('The last caption ends after the video. Check the last timestamp.','El último subtítulo termina después del vídeo. Revisa el tiempo final.'),
  encoding:b('Save the track as UTF-8 without control characters.','Guarda la pista en UTF-8 sin caracteres de control.'),
  length:b('Split this caption. The limit is 1,500 characters per cue.','Divide este subtítulo. El límite es de 1.500 caracteres por segmento.'),
  markup:b('Use plain text without tags, formatting codes or time arrows.','Usa texto plano sin etiquetas, formato ni flechas de tiempo.'),
  duration:b('The end time must follow the start time.','El tiempo final debe ser posterior al inicial.'),
  overlap:b('Use ordered captions, one at a time. These times overlap or run backwards.','Ordena los subtítulos por tiempo y evita que se superpongan.'),
  settings:b('Remove styles, regions and positioning commands before importing.','Quita estilos, regiones y posiciones antes de importar la pista.'),
  time:b('Check the time line. Try 00:01.000 --> 00:03.000 for WebVTT or 00:00:01,000 --> 00:00:03,000 for SRT.','Comprueba los tiempos. Usa 00:01.000 --> 00:03.000 en WebVTT o 00:00:01,000 --> 00:00:03,000 en SRT.'),
  header:b('Put WEBVTT on the first line, then leave one line empty.','Escribe WEBVTT en la primera línea y deja vacía la segunda.'),
  format:b('Load a plain SRT or WebVTT caption track.','Abre una pista de texto plano SRT o WebVTT.'),
  empty:b('Every caption needs both timing and text.','Cada subtítulo debe tener tiempos y texto.'),
  detector:b('The local detector did not load. Retry or choose the fixed layout.','No se cargó el detector local. Vuelve a intentar o usa la posición fija.'),
  seek:b('The browser could not sample this video. Try a different encoding or use the fixed layout.','El navegador no pudo leer los fotogramas. Cambia la codificación o usa la posición fija.'),
  connection:b('Could not load the bundled lesson. Retry or open your own files.','No se pudo cargar la lección incluida. Reintenta o abre tus archivos.'),
  share:b('The player could not be packaged. Reload the page assets and try again.','No se pudo crear el reproductor. Comprueba la conexión con la página y vuelve a intentarlo.'),
  other:b('Could not open this pair. Check the video and subtitle formats.','No se pudo abrir el material. Revisa el formato del vídeo y de los subtítulos.')
 }
 const reason={
   fit:b('The caption needs more room.','El texto necesita más espacio.'),
   keep:b('A protected area is in the way.','Una zona protegida quedaría tapada.'),
   ink:b('The scan found possible text there.','El detector encontró posible texto en esa zona.'),
   missing:b('No scan is available.','No hay un análisis disponible.'),
   fewer:b('The top position overlaps fewer highlighted pixels.','Arriba hay menos cruce con el mapa de texto.'),
   stable:b('Keeps the position stable across captions.','Conserva la posición entre subtítulos.'),
   pin:b('Uses your preferred position.','Se aplica la posición que elegiste.'),
   fallback:b('Your preference would cover content or exceed the space.','Tu elección taparía contenido o no cabría.'),
   clear:b('No conflict found in the sample.','No se detectó un conflicto en la muestra.')
 }
 const position={top:b('Top','Arriba'),bottom:b('Bottom','Abajo'),below:b('Below video','Fuera del vídeo'),off:b('Off','Sin texto')}
 const sampleTitle=b('First quarter','Cuarto creciente')
 const ui={b,es,reason,position,sampleTitle,errors}
 ui.message=error=>(error.line?b('Line ','Línea ')+error.line+'. ':'')+(errors[error.code||error.message]||errors.other)
 return ui
}
