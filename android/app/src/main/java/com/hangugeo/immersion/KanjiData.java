package com.hangugeo.immersion;

import android.content.Context;

import org.json.JSONArray;
import org.json.JSONObject;

import java.io.ByteArrayOutputStream;
import java.io.InputStream;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.Collections;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

/** TOPIK words for the widget, read from assets/widget-kanji.json (built by tools/build-widget-data.mjs).
 *  Row format: [word, meaning, romanization, "", hanja, "", example sentence, "", sentence meaning, ""]. */
final class KanjiData {
    static String levelName(int level) { return "TOPIK " + level; }

    static final class Kanji {
        String c, meaning, on, onRomaji, kun, kunRomaji, word, wordReading, wordMeaning, wordRomaji;
        int level;

        /** Romanization of the pronounced form: "hakgyo" */
        String romaji() { return on; }
        /** Second line: the Hanja the word comes from ("漢 學校"), else nothing */
        String kana() { return kun == null || kun.isEmpty() ? "" : "漢 " + kun; }
        /** Example sentence with its meaning: "학교에 가요. — I go to school." or "" */
        String wordLine() {
            if (word == null || word.isEmpty()) return "";
            return wordMeaning == null || wordMeaning.isEmpty() ? word : word + " — " + wordMeaning;
        }
        /** What the voice button says: the word, then the example sentence. */
        String speech() {
            StringBuilder s = new StringBuilder(c).append(". ");
            if (word != null && !word.isEmpty()) s.append(word);
            return s.toString();
        }
        /** Text size for the word on the widget: long words get smaller so they fit next to the details */
        float sizeSp() { int n = c.length(); return n <= 2 ? 52f : n == 3 ? 40f : n == 4 ? 32f : 26f; }
    }

    private static Map<Integer, List<Kanji>> cache;

    static synchronized List<Kanji> list(Context ctx, int level) {
        if (cache == null) cache = load(ctx.getApplicationContext());
        List<Kanji> l = cache.get(level);
        return l != null ? l : Collections.emptyList();
    }

    static Kanji at(Context ctx, int level, int index) {
        List<Kanji> l = list(ctx, level);
        if (l.isEmpty()) return null;
        return l.get(Math.floorMod(index, l.size()));
    }

    private static Map<Integer, List<Kanji>> load(Context ctx) {
        Map<Integer, List<Kanji>> map = new HashMap<>();
        try (InputStream in = ctx.getAssets().open("widget-kanji.json")) {
            ByteArrayOutputStream buf = new ByteArrayOutputStream();
            byte[] b = new byte[16384];
            for (int n; (n = in.read(b)) > 0; ) buf.write(b, 0, n);
            JSONObject root = new JSONObject(buf.toString(StandardCharsets.UTF_8.name()));
            for (int level = 1; level <= 6; level++) {
                JSONArray arr = root.optJSONArray(String.valueOf(level));
                List<Kanji> list = new ArrayList<>();
                if (arr != null) for (int i = 0; i < arr.length(); i++) {
                    JSONArray r = arr.getJSONArray(i);
                    Kanji k = new Kanji();
                    k.level = level;
                    k.c = r.optString(0); k.meaning = r.optString(1);
                    k.on = r.optString(2); k.onRomaji = r.optString(3);
                    k.kun = r.optString(4); k.kunRomaji = r.optString(5);
                    k.word = r.optString(6); k.wordReading = r.optString(7); k.wordMeaning = r.optString(8);
                    k.wordRomaji = r.optString(9);
                    list.add(k);
                }
                map.put(level, list);
            }
        } catch (Exception e) {
            android.util.Log.e("KanjiData", "Could not load widget-kanji.json", e);
        }
        return map;
    }

    private KanjiData() {}
}
