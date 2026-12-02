import type { TFunc } from '../i18n/locale'
import type { ShowAnnotationLabels } from './ShowAnnotations'

export function showAnnotationLabels(t: TFunc): ShowAnnotationLabels {
  return {
    pointer: t('paneOverlayPointer'),
    text: t('paneOverlayText'),
    pen: t('paneOverlayPen'),
    highlighter: t('paneOverlayHighlighter'),
    rectangle: t('paneOverlayRectangle'),
    ellipse: t('paneOverlayEllipse'),
    line: t('paneOverlayLine'),
    arrow: t('paneOverlayArrow'),
    laser: t('paneOverlayLaser'),
    shapes: t('paneOverlayShapes'),
    color: t('paneOverlayColor'),
    colorWheel: t('paneOverlayColorWheel'),
    brightness: t('paneOverlayBrightness'),
    hex: t('paneOverlayHex'),
    thickness: t('paneOverlayThickness'),
    thin: t('paneOverlayThin'),
    medium: t('paneOverlayMedium'),
    thick: t('paneOverlayThick'),
    textSize: t('paneOverlayTextSize'),
    undo: t('paneOverlayUndo'),
    clear: t('paneOverlayClear'),
    textHint: t('paneOverlayTextHint'),
  }
}
