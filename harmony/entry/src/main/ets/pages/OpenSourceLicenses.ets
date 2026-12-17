import { util } from '@kit.ArkTS';
import { Localizer } from '../core/Localizer';
import { SheetHeading } from './SheetHeading';

interface ILibraryNotice {
  name: string;
  version: string;
  license: string;
  text: string;
}

@Component
export struct OpenSourceLicenses {
  @StorageProp('fowLanguage') l10n: Localizer = new Localizer();
  @StorageLink('navigationHeight') bottom: number = 0;
  @State libraries: ILibraryNotice[] = [];
  @State opened: boolean = false;
  @State selected?: ILibraryNotice = undefined;

  aboutToAppear(): void {
    try {
      const bytes = this.getUIContext().getHostContext()!.resourceManager.getRawFileContentSync('third-party-licenses.json');
      const text = util.TextDecoder.create('utf-8', { fatal: true }).decodeToString(bytes);
      const libraries = JSON.parse(text) as ILibraryNotice[];
      // Reflow hard-wrapped paragraphs for narrow screens.
      for (const library of libraries) {
        library.text = library.text.split(/\n\s*\n/).map((paragraph: string) =>
          paragraph.trim().replace(/\n\s*/g, ' ')).join('\n\n');
      }
      this.libraries = libraries;
    } catch {
      this.libraries = [];
    }
  }

  @Builder
  private item(library: ILibraryNotice) {
    Row({ space: 8 }) {
      Text(library.name).fontSize(16).fontWeight(FontWeight.Medium).fontColor($r('app.color.ink')).flexShrink(1)
      Text(library.version).fontSize(13).fontColor($r('app.color.muted'))
      Blank()
      Text(library.license).fontSize(14).fontColor($r('app.color.muted'))
      SymbolGlyph($r('sys.symbol.chevron_right')).fontSize(12).fontColor([$r('app.color.muted')])
    }.width('100%').constraintSize({ minHeight: 54 }).accessibilityGroup(true).onClick(() => {
      this.selected = library;
      this.opened = true;
    })
  }

  @Builder
  private content() {
    Column() {
      if (this.selected) {
        SheetHeading({ title: this.selected.name + ' ' + this.selected.version, detail: this.selected.license,
          close: () => { this.opened = false; } })
        Scroll() {
          Text(this.selected.text).fontSize(14).lineHeight(21).fontColor($r('app.color.ink')).width('100%')
            .wordBreak(WordBreak.BREAK_WORD)
            .copyOption(CopyOptions.LocalDevice).padding({ left: 22, right: 22, bottom: 12 })
        }.layoutWeight(1).width('100%').align(Alignment.Top).edgeEffect(EdgeEffect.None)
      }
    }.width('100%').height('100%').padding({ bottom: this.getUIContext().px2vp(this.bottom) + 8 })
  }

  build() {
    Column() {
      if (!this.libraries.length) {
        Text(this.l10n.t('无法读取开源许可')).fontColor($r('app.color.muted')).padding(16)
      }
      ForEach(this.libraries, (library: ILibraryNotice, index: number) => {
        if (index > 0) {
          Divider().color($r('app.color.separator'))
        }
        this.item(library)
      }, (library: ILibraryNotice) => library.name + '@' + library.version)
    }.width('100%').padding({ left: 16, right: 14 }).borderRadius(18).backgroundColor($r('app.color.surface'))
    .bindSheet($$this.opened, this.content(), {
      height: '80%', preferType: SheetType.BOTTOM, showClose: false, backgroundColor: $r('app.color.surface')
    })
  }
}
