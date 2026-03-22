ZIP_NAME = youtube-history-shortcut.zip

.PHONY: zip clean

zip:
	zip -r $(ZIP_NAME) src/

clean:
	rm -f $(ZIP_NAME)
