import {signature,icon,buttonIcon} from './common.js'

export function shell({b,es}){
 const close=buttonIcon('x',b('Close','Cerrar'),'data-close')
 return `<a href="#desk" class="skip">${b('Go to video','Ir al vídeo')}</a>
 <header class="mast"><div class="page">
   ${signature()}
   <nav aria-label="${b('Tools','Herramientas')}">
     <button type="button" class="language" id="language" lang="${es?'en':'es'}" title="${es?'English':'Español'}">${icon('earth',17)}${es?'EN':'ES'}</button>
     <button type="button" class="how" id="how" aria-label="${b('How it works','Cómo funciona')}">${icon('help',19)}<span>${b('How it works','Cómo funciona')}</span></button>
     <span class="rule"></span>
     <button class="btn" id="open">${icon('folder',19)}${b('Open files','Abrir archivos')}</button>
     <button class="btn primary" id="export" disabled>${icon('export',19)}${b('Export lesson','Exportar lección')}</button>
   </nav>
 </div></header>
 <main id="desk" class="page" tabindex="-1">
   <div id="load" class="load-block" aria-live="polite">
     <div class="loading-mark">${icon('adaptive',42)}</div>
     <div class="load-line"><h1 id="load-title">${b('Opening the sample…','Abriendo el ejemplo…')}</h1>
     <p class="progress-copy"></p><progress max="1" class="progress" aria-label="${b('Lesson scan','Análisis de la lección')}"></progress></div>
     <button id="retry" class="btn" hidden>${icon('repeat')}${b('Retry','Reintentar')}</button>
   </div>
   <div id="workspace" hidden>
    <div class="lesson-heading">
      <div>
        <div class="name-row"><h1 id="name" dir="auto"></h1>
          <span class="flag" id="sample">${b('Sample','Ejemplo')}</span>
        </div>
        <p id="guide-line"></p>
      </div>
      <div class="privacy">${icon('lock',16)}${b('Your files stay in this browser','Tus archivos se quedan en el navegador')}</div>
    </div>
    <div class="desk-grid">
      <div class="work-pane">
        <section class="viewer" id="preview" aria-label="${b('Lesson preview','Vista previa de la lección')}"></section>
        <div class="scan-bar">
          <button class="btn" id="map" aria-pressed="false">${icon('eye',18)}${b('Show detections','Ver detecciones')}</button>
          <button class="btn" id="protect">${icon('region',18)}${b('Protect area','Proteger zona')}</button>
          <button class="undo" id="undo" disabled>${icon('undo',17)}${b('Undo','Deshacer')}</button>
        </div>
        <div class="tools-draw" hidden id="drawing">
          <div><strong>${b('Keep this area visible','Deja visible esta zona')}</strong>
            <p id="draw-instructions">${b('Drag on the picture or move the rectangle with the arrows. Shift + arrows resizes it. Enter saves. Esc cancels.','Arrastra sobre la imagen o mueve el recuadro con las flechas. Mayús y flechas cambian su tamaño. Intro guarda. Esc cancela.')}</p></div>
          <div class="actions"><button class="btn" id="cancel-draw">${b('Cancel','Cancelar')}</button>
          <button class="btn primary" id="save-draw">${icon('check',17)}${b('Keep clear','Proteger')}</button></div>
        </div>
        <section class="cue-work" aria-labelledby="cue-heading">
          <div class="explain">
            <span id="decision" aria-hidden="true"></span>
            <div><h2 id="cue-heading"></h2><p id="explanation"></p></div>
          </div>
          <div class="preferences">
            <label class="preference">${b('Preferred position','Posición preferida')}
              <select id="preference">
               <option value="auto">${b('Automatic','Automática')}</option>
               <option value="top">${b('Top','Arriba')}</option>
               <option value="bottom">${b('Bottom','Abajo')}</option>
               <option value="below">${b('Below video','Fuera del vídeo')}</option>
              </select>
            </label>
            <button class="btn" id="review" aria-pressed="false"></button>
          </div>
          <div id="areas" hidden></div>
          <button class="text-btn to-list" id="to-list">${icon('list',18)}${b('Back to captions','Volver a la lista')}</button>
        </section>
      </div>
      <aside class="review" aria-labelledby="review-title">
        <div class="review-head"><h2 id="review-title">${b('Caption check','Revisión')}</h2>
          <div class="review-menu">
            <span class="count" id="count"></span>
            ${buttonIcon('folder',b('Save or resume review','Guardar o retomar la revisión'),'id="progress-files"')}
          </div>
        </div>
        <div class="review-blurb"><p id="risk-line"></p>
          <button id="report" class="report-link">${icon('stats',17)}${b('Compare sizes','Comparar tamaños')}</button>
        </div>
        <div class="tabs">
          <button id="all" class="tab" aria-pressed="true"></button>
          <button id="risks" class="tab" aria-pressed="false"></button>
          <button id="pending" class="tab" aria-pressed="false"></button>
        </div>
        <ol class="list" id="list"></ol><p id="no-matches" hidden></p>
        <div class="review-tail">
          <span class="progress-number" id="review-count"></span>
          <div class="track" aria-hidden="true"><span></span></div>
          <button type="button" id="next-review" class="text-btn">${b('Next','Siguiente')}${icon('forward',16)}</button>
        </div>
      </aside>
    </div>
    <div class="footnote">
      <p>${icon('info',17)}<span id="coverage"></span></p>
      <button class="foot-link" id="source-files">${b('Lesson files','Archivos de la lección')}</button>
    </div>
   </div>
 </main>
 <footer class="page site-footer">
   <span>CueLedge</span>
   <div><button id="credits">${b('Sources & licenses','Fuentes y licencias')}</button>
    <a href="https://github.com/EazyHood/cueledge" target="_blank" rel="noopener noreferrer">GitHub ↗</a></div>
 </footer>
 <div id="notice" role="status" aria-live="polite"></div>

 <dialog id="import-box" aria-labelledby="open-heading">
   <div class="dialog-heading"><h2 id="open-heading">${b('Open a lesson','Abrir una lección')}</h2>${close}</div>
   <form id="load-form">
     <p>${b('Choose a video and a separate caption track. Both stay on your device.','Elige un vídeo y una pista de subtítulos. Ambos se quedan en tu dispositivo.')}</p>
     <label class="field">${b('Video','Vídeo')}
       <input id="video-file" required type="file" accept=".mp4,.m4v,.webm,video/mp4,video/webm">
       <small>MP4 · WebM · 60 MiB · 10 min</small>
     </label>
     <label class="field">${b('Captions','Subtítulos')}
       <input id="track-file" required type="file" accept=".vtt,.srt">
       <small>${b('Plain UTF-8 SRT or WebVTT. Up to 160 captions, with no overlap or styling.','SRT o WebVTT de texto plano UTF-8. Hasta 160 subtítulos sin solapamiento ni estilos.')}</small>
     </label>
     <label class="field">${b('Lesson title','Título de la lección')}
       <input id="title-in" maxlength="96" autocomplete="off" placeholder="${b('Name for students','Título para el alumnado')}">
     </label>
     <label class="field">${b('Language of the captions','Idioma de la pista')}
       <select id="track-lang">
         <option value="en" ${es?'':'selected'}>English</option>
         <option value="es" ${es?'selected':''}>Español</option>
         <option value="und">${b('Other / mixed','Otro / mixto')}</option>
       </select>
     </label>
     <label class="option"><input type="checkbox" id="skip-scan">${b('Use fixed captions below the picture without a scan','Usar subtítulos fijos fuera del vídeo sin analizarlo')}</label>
     <p class="fine" id="replace-note" hidden>${b('Opening another lesson replaces the current one. To keep editing later, save a JSON review first.','Abrir otra lección reemplaza la actual. Para seguir editando más adelante guarda la revisión en JSON.')}</p>
     <div id="replace-check" hidden>
       <button class="foot-link" type="button" id="before-replace">${b('Save or restore a review','Guardar o recuperar una revisión')}</button>
       <label class="option"><input type="checkbox" id="replace-confirm">${b('Replace my unsaved review','Reemplazar mi revisión sin guardar')}</label>
     </div>
     <p role="alert" class="problem" id="import-error" hidden></p>
     <div class="actions"><button class="text-btn" id="sample-open" type="button">${b('Load sample','Cargar ejemplo')}</button>
       <button class="btn primary" type="submit" id="scan">${icon('forward',18)}${b('Open lesson','Abrir lección')}</button>
     </div>
   </form>
   <div id="scanning" hidden>
     <p class="progress-copy" role="status"></p>
     <progress max="1" class="progress" aria-label="${b('Scanning','Analizando')}"></progress>
     <div class="actions"><button id="cancel-load" class="btn">${b('Cancel','Cancelar')}</button></div>
   </div>
 </dialog>
 <dialog id="general" aria-labelledby="general-title">
   <div class="dialog-heading"><h2 id="general-title"></h2>${close}</div>
   <div id="general-content"></div>
 </dialog>
 <dialog id="tryout" aria-labelledby="tryout-heading">
   <div class="dialog-heading">
     <h2 id="tryout-heading">${b('Student view','Vista del estudiante')}</h2>
     <div class="seg" id="test-width" role="group" aria-label="${b('Preview width','Ancho de muestra')}">
       <button type="button" id="preview-fluid" aria-pressed="true">${b('Full width','Ancho total')}</button>
       <button type="button" id="preview-phone" aria-pressed="false">360 px</button>
     </div>
     ${close}
   </div>
   <div class="preview-wrap"></div>
 </dialog>`
}
