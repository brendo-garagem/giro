package app.giro.vendas

import android.os.Bundle
import androidx.activity.OnBackPressedCallback
import androidx.activity.enableEdgeToEdge

// Fonte deste arquivo: src-tauri/android/. O scripts/android.sh copia para gen/, que não vai para o Git.
class MainActivity : TauriActivity() {
  override fun onCreate(savedInstanceState: Bundle?) {
    enableEdgeToEdge()
    super.onCreate(savedInstanceState)
    // "Voltar" sem nada aberto só minimiza. O padrão encerra o app e perde a venda em andamento.
    onBackPressedDispatcher.addCallback(this, object : OnBackPressedCallback(true) {
      override fun handleOnBackPressed() { moveTaskToBack(true) }
    })
  }
}
