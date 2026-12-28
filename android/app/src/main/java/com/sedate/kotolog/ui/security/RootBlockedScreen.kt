package com.sedate.kotolog.ui.security

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.systemBarsPadding
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.Path
import androidx.compose.ui.graphics.StrokeCap
import androidx.compose.ui.graphics.StrokeJoin
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.sedate.kotolog.security.DeviceIntegrityReport
import com.sedate.kotolog.ui.theme.KotoLogColors

@Composable
fun RootBlockedScreen(
    report: DeviceIntegrityReport,
    onDevBypass: () -> Unit,
    onCloseApp: () -> Unit,
) {
    val accentColor = if (report.isDevEnvironment) KotoLogColors.Warning else KotoLogColors.Error
    val containerColor = if (report.isDevEnvironment) {
        KotoLogColors.Warning.copy(alpha = 0.12f)
    } else {
        KotoLogColors.ErrorContainer
    }
    val borderColor = if (report.isDevEnvironment) {
        KotoLogColors.Warning.copy(alpha = 0.35f)
    } else {
        KotoLogColors.ErrorBorder
    }

    Box(
        modifier = Modifier
            .fillMaxSize()
            .background(KotoLogColors.Background)
            .systemBarsPadding()
            .padding(24.dp),
        contentAlignment = Alignment.Center,
    ) {
        Surface(
            modifier = Modifier.fillMaxWidth(),
            shape = RoundedCornerShape(24.dp),
            color = KotoLogColors.Surface,
            border = BorderStroke(1.dp, KotoLogColors.SurfaceBorder),
            tonalElevation = 0.dp,
        ) {
            Column(
                modifier = Modifier
                    .fillMaxWidth()
                    .verticalScroll(rememberScrollState())
                    .padding(24.dp),
                horizontalAlignment = Alignment.CenterHorizontally,
                verticalArrangement = Arrangement.spacedBy(14.dp),
            ) {
                Box(
                    modifier = Modifier
                        .size(72.dp)
                        .background(containerColor, CircleShape)
                        .border(1.dp, borderColor, CircleShape),
                    contentAlignment = Alignment.Center,
                ) {
                    ShieldAlertIcon(
                        color = accentColor,
                        modifier = Modifier.size(34.dp),
                    )
                }

                Text(
                    text = if (report.isDevEnvironment) {
                        "Peringatan Integritas (Mode Dev)"
                    } else {
                        "Perangkat Terdeteksi Root"
                    },
                    color = KotoLogColors.TextPrimary,
                    fontSize = 20.sp,
                    fontWeight = FontWeight.Bold,
                    textAlign = TextAlign.Center,
                )

                Text(
                    text = if (report.isDevEnvironment) {
                        "KotoLog Dev mendeteksi sinyal root atau modifikasi sistem. Karena ini build development, kamu tetap dapat melanjutkan untuk pengujian."
                    } else {
                        "Demi menjaga keamanan akun, data lokal, dan sinkronisasi cloud, KotoLog tidak dapat dijalankan pada perangkat yang telah di-root atau dimodifikasi."
                    },
                    color = KotoLogColors.TextSecondary,
                    fontSize = 14.sp,
                    lineHeight = 20.sp,
                    textAlign = TextAlign.Center,
                )

                if (report.isDevEnvironment && report.signals.isNotEmpty()) {
                    Column(
                        modifier = Modifier
                            .fillMaxWidth()
                            .background(KotoLogColors.Background, RoundedCornerShape(14.dp))
                            .border(1.dp, KotoLogColors.SurfaceBorder, RoundedCornerShape(14.dp))
                            .padding(14.dp),
                        verticalArrangement = Arrangement.spacedBy(6.dp),
                    ) {
                        Text(
                            text = "Sinyal terdeteksi (${report.signals.size})",
                            color = KotoLogColors.Warning,
                            fontSize = 12.sp,
                            fontWeight = FontWeight.SemiBold,
                        )
                        report.signals.forEach { signal ->
                            Text(
                                text = "• $signal",
                                color = KotoLogColors.TextSecondary,
                                fontSize = 12.sp,
                                lineHeight = 16.sp,
                            )
                        }
                    }
                }

                Spacer(modifier = Modifier.height(4.dp))

                if (report.isDevEnvironment) {
                    Button(
                        onClick = onDevBypass,
                        modifier = Modifier
                            .fillMaxWidth()
                            .height(48.dp),
                        shape = RoundedCornerShape(14.dp),
                        colors = ButtonDefaults.buttonColors(
                            containerColor = KotoLogColors.Primary,
                            contentColor = KotoLogColors.OnPrimary,
                        ),
                    ) {
                        Text(
                            text = "Lanjutkan (Mode Dev)",
                            fontWeight = FontWeight.Bold,
                            fontSize = 14.sp,
                        )
                    }

                    OutlinedButton(
                        onClick = onCloseApp,
                        modifier = Modifier
                            .fillMaxWidth()
                            .height(48.dp),
                        shape = RoundedCornerShape(14.dp),
                        border = BorderStroke(1.dp, KotoLogColors.SurfaceBorder),
                    ) {
                        Text(
                            text = "Tutup Aplikasi",
                            color = KotoLogColors.TextSecondary,
                            fontWeight = FontWeight.SemiBold,
                            fontSize = 14.sp,
                        )
                    }
                } else {
                    Button(
                        onClick = onCloseApp,
                        modifier = Modifier
                            .fillMaxWidth()
                            .height(48.dp),
                        shape = RoundedCornerShape(14.dp),
                        colors = ButtonDefaults.buttonColors(
                            containerColor = KotoLogColors.Error,
                            contentColor = KotoLogColors.TextPrimary,
                        ),
                    ) {
                        Text(
                            text = "Tutup Aplikasi",
                            fontWeight = FontWeight.Bold,
                            fontSize = 14.sp,
                        )
                    }
                }

                Text(
                    text = "It's Sedate Time • KotoLog Security",
                    color = KotoLogColors.TextSecondary.copy(alpha = 0.65f),
                    fontSize = 11.sp,
                )
            }
        }
    }
}

@Composable
private fun ShieldAlertIcon(
    color: androidx.compose.ui.graphics.Color,
    modifier: Modifier = Modifier,
) {
    Canvas(modifier = modifier) {
        val w = size.width
        val h = size.height
        val shieldPath = Path().apply {
            moveTo(w * 0.5f, h * 0.06f)
            lineTo(w * 0.88f, h * 0.22f)
            lineTo(w * 0.88f, h * 0.50f)
            cubicTo(w * 0.88f, h * 0.74f, w * 0.70f, h * 0.88f, w * 0.50f, h * 0.95f)
            cubicTo(w * 0.30f, h * 0.88f, w * 0.12f, h * 0.74f, w * 0.12f, h * 0.50f)
            lineTo(w * 0.12f, h * 0.22f)
            close()
        }
        drawPath(
            path = shieldPath,
            color = color,
            style = Stroke(width = w * 0.08f, cap = StrokeCap.Round, join = StrokeJoin.Round),
        )
        drawLine(
            color = color,
            start = Offset(w * 0.5f, h * 0.34f),
            end = Offset(w * 0.5f, h * 0.56f),
            strokeWidth = w * 0.085f,
            cap = StrokeCap.Round,
        )
        drawCircle(
            color = color,
            radius = w * 0.05f,
            center = Offset(w * 0.5f, h * 0.70f),
        )
    }
}
