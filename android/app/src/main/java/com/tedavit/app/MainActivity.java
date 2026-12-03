package com.tedavit.app;

import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(android.os.Bundle savedInstanceState) {
        registerPlugin(FirebaseConfigPlugin.class);
        super.onCreate(savedInstanceState);
    }
}
