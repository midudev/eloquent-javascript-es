SOURCES := $(sort $(wildcard [0-9][0-9]_*.md))
CHAPTERS := $(basename $(SOURCES))

SVGS := $(wildcard img/*.svg)

all: html book.pdf book_mobile.pdf book.epub book.mobi

.PHONY: html test
html: $(foreach CHAP,$(CHAPTERS),html/$(CHAP).html)
	bun src/build_client.mjs
	bun src/pages.mjs

# The navigation uses neighbouring chapter titles and the renderer reads image sizes.
html/%.html: %.md $(SOURCES) $(wildcard img/*.jpg img/*.png img/*.svg) \
             src/render_html.mjs src/chapter.html src/seo.mjs src/markdown.mjs src/transform.mjs \
             src/build_code.mjs src/varify.mjs src/pseudo_json.mjs bun.lock
	bun src/build_code.mjs $<
	bun src/render_html.mjs $< > $@.tmp && mv $@.tmp $@

test:
	@$(MAKE) -j4 check-examples check-links check-site
	@echo Done.

# Make can render independent chapters concurrently. All checks share the
# completed HTML build, including the code files used by the examples.
.PHONY: check-examples check-links check-site
check-examples check-links check-site: html

check-examples:
	@TZ=Europe/Madrid node src/run_tests.mjs $(SOURCES)

check-links:
	@bun src/check_links.mjs

check-site:
	@bun test

tex: $(foreach CHAP,$(CHAPTERS),pdf/$(CHAP).tex) pdf/hints.tex $(patsubst img/%.svg,img/generated/%.pdf,$(SVGS))

book.pdf: tex pdf/book.tex
	cd pdf && sh build.sh book
	mv pdf/book.pdf .	

pdf/book_mobile.tex: pdf/book.tex
	cat pdf/book.tex | sed -e 's/natbib}/natbib}\n\\usepackage[a5paper, left=5mm, right=5mm]{geometry}/' | sed -e 's/setmonofont.Scale=0.8./setmonofont[Scale=0.75]/' > pdf/book_mobile.tex

book_mobile.pdf: pdf/book_mobile.tex tex
	cd pdf && sh build.sh book_mobile
	mv pdf/book_mobile.pdf .	

pdf/hints.tex: $(foreach CHAP,$(CHAPTERS),$(CHAP).md) src/extract_hints.mjs
	node src/extract_hints.mjs | node src/render_latex.mjs - > $@

img/generated/%.pdf: img/%.svg
	inkscape --export-pdf=$@ $<

pdf/%.tex: %.md
	node src/render_latex.mjs $< > $@

book.epub: epub/titlepage.xhtml epub/toc.xhtml epub/hints.xhtml $(foreach CHAP,$(CHAPTERS),epub/$(CHAP).xhtml) \
           epub/content.opf.src epub/style.css src/add_images_to_epub.mjs
	rm -f $@
	grep '<img' epub/*.xhtml | sed -e 's/.*src="\([^"]*\)".*/\1/' | xargs -I{} rsync -R "{}" epub
	node src/add_images_to_epub.mjs
	cd epub; zip -X ../$@ mimetype
	cd epub; zip -X ../$@ -r * -x mimetype -x *.src

epub/toc.xhtml: epub/toc.xhtml.src $(foreach CHAP,$(CHAPTERS),epub/$(CHAP).xhtml) epub/hints.xhtml
	node src/generate_epub_toc.mjs $^ > $@

epub/%.xhtml: %.md src/render_html.mjs
	node src/render_html.mjs --epub $< > $@

epub/hints.xhtml: $(foreach CHAP,$(CHAPTERS),$(CHAP).md) src/extract_hints.mjs src/render_html.mjs
	node src/extract_hints.mjs | node src/render_html.mjs --epub - > $@

epubcheck: book.epub
	epubcheck book.epub 2>&1 | grep -v 'img/.*\.svg'

book.mobi: book.epub img/cover.jpg
	ebook-convert book.epub book.mobi --output-profile=kindle --cover=img/cover.jpg --remove-first-image
