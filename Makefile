EXTENSION_FILES = manifest.json content.js background.js icon.svg icon16.png icon48.png icon128.png
ZIP_NAME = youtube-history-shortcut.zip

.PHONY: zip clean

zip:
	zip $(ZIP_NAME) $(EXTENSION_FILES)

clean:
	rm -f $(ZIP_NAME)
