package gr.timenei.app;

import android.content.ContentProvider;
import android.content.ContentValues;
import android.content.Context;
import android.database.Cursor;
import android.database.MatrixCursor;
import android.net.Uri;
import android.os.ParcelFileDescriptor;
import android.provider.OpenableColumns;
import java.io.File;
import java.io.FileNotFoundException;

/** Δίνει μόνο για ανάγνωση το αρχείο παρέας που μόλις μοιράστηκες, και μόνο στην εφαρμογή που διάλεξες. */
public class ShareProvider extends ContentProvider {
    static final String AUTHORITY = "gr.timenei.app.share";

    static File dir(Context c) { File d = new File(c.getCacheDir(), "share"); d.mkdirs(); return d; }

    private File file(Uri u) throws FileNotFoundException {
        String n = u.getLastPathSegment();
        if (n == null || n.contains("/") || n.contains("..")) throw new FileNotFoundException();
        File f = new File(dir(getContext()), n);
        if (!f.isFile()) throw new FileNotFoundException();
        return f;
    }

    @Override public boolean onCreate() { return true; }
    @Override public String getType(Uri u) { return "application/json"; }
    @Override public ParcelFileDescriptor openFile(Uri u, String mode) throws FileNotFoundException {
        return ParcelFileDescriptor.open(file(u), ParcelFileDescriptor.MODE_READ_ONLY);
    }
    @Override public Cursor query(Uri u, String[] cols, String sel, String[] args, String sort) {
        if (cols == null) cols = new String[] { OpenableColumns.DISPLAY_NAME, OpenableColumns.SIZE };
        MatrixCursor c = new MatrixCursor(cols, 1);
        try {
            File f = file(u);
            Object[] row = new Object[cols.length];
            for (int k = 0; k < cols.length; k++) row[k] = OpenableColumns.DISPLAY_NAME.equals(cols[k]) ? (Object) f.getName() : OpenableColumns.SIZE.equals(cols[k]) ? (Object) Long.valueOf(f.length()) : null;
            c.addRow(row);
        } catch (FileNotFoundException e) { /* κενή απάντηση */ }
        return c;
    }
    @Override public Uri insert(Uri u, ContentValues v) { return null; }
    @Override public int delete(Uri u, String s, String[] a) { return 0; }
    @Override public int update(Uri u, ContentValues v, String s, String[] a) { return 0; }
}
