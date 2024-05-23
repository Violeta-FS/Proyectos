package Estacionamiento;

import java.text.SimpleDateFormat;
import java.util.Date;
import java.time.LocalTime;

//									**SISTEMA QUE CALCULE PRECIO DE ESTACIONAMIENTO**
//En un estacionamiento se pedirá que el usuario indique si es cliente frecuente o cliente ocasional, así 
//como las horas que estuvo, de acuerdo al tiempo de servicio se mostrará el total a pagar.
//-----------------------------------------
//| Usuario  | # de horas   | Precio      |
//|----------|----------------------------|
//|Ocasional |1hr a 3hrs    |$20.00 por hr|
//|Ocasional |Mayor a 3hrs  |$15.00 por hr|
//|Ocasional |24hrs         |$250.00	  |
//|Frecuente |1hr a 3hrs    |$15.00 por hr|
//|Frecuente |Mayor a 3hrs  |$12.00 por hr|
//|Frecuente |24hrs         |$220.00	  |
//-----------------------------------------
//Las primeras 3 hrs se cobra $20.00 por hora a cliente ocasional y $12.00 por hora cliente frecuente.
	//Ejemplo: 4 hrs. en total paga: $20.00 + $20.00 + $20 + $15.00 = $75.00
//Si son más de 24 horas las horas restantes en $15.00 por hora para cliente ocasional y $12.00 frecuente.
	//Ejemplo: 30 horas = 30-24 = 6 horas, pagaría $250.00 (24 horas) + $90.00 (6 horas) = $340.00 
//Si el precio excede $250.00 y son menos de 24 horas el precio se queda en $250.00 para cliente ocasional
// y $220.00 para cliente frecuente.

//--------Importar librerías---------- 
import java.util.Scanner;								//Acepta datos desde teclado

public class PagoEstacionamiento {
	private static Date fechaActual = new Date();
	private static SimpleDateFormat fecha = new SimpleDateFormat("dd/MM/yyyy");
	private static LocalTime horaActual = LocalTime.now();

	public static void main(String[] args) {
		
		//--Declaración de variables--
		int numhrs = 0;
		int cliente = 0;
		double precioTotal = 0;
		double PrecioTotal = 0;
		
		System.out.println("Fecha: " + fecha.format(fechaActual));
		System.out.println("Hora: " + horaActual);
		
		Scanner sc = new Scanner(System.in);
		System.out.println("Ingrese tipo de cliente (1-Frecuente, 2 Ocasional)");
		cliente = sc.nextInt();
			
	if(cliente == 1) {
		System.out.println("Ingrese cantidad de horas que estuvo estacionado: ");	//Pedir número de horas estacionado
		numhrs = sc.nextInt();							//Teclear número de horas enteras
		precioTotal = calcularPrecioFrecuente(numhrs);			//Invocamos método calcularPrecio
		System.out.println("Total a pagar: $" + precioTotal);

	}else if(cliente == 2) {
		System.out.println("Ingrese cantidad de horas que estuvo estacionado: ");	//Pedir número de horas estacionado
		numhrs = sc.nextInt();							//Teclear número de horas enteras
		PrecioTotal = CalcularPrecioOcasional(numhrs);			//Invocamos método calcularPrecio
		System.out.println("Total a pagar: $" + PrecioTotal);

	}else {
		System.out.println("Ingrese tipo de cliente correcto");
	}
	}
	
//---------Método calcularPrecioClienteFrecuente--------
	public static double calcularPrecioFrecuente (int hrs) {
		//--Declaración de variables--
		double precio = 0;
		double precioResto = 0;
		int restoHrs = 0;
		int dias = 0;
		
		if (hrs<24) {
			if (hrs<=3) {								//Si las horas son menor o igual a 3
				precio = hrs* 15;						//pagar $20.00 la hora
			}else {
				precio = ((3*15) + ((hrs - 3) * 12));	//Son más de 3 horas, las 3 primeras horas se cobran en $20.00 y las demás en $15.00
				if (precio>=220) {						//Sí el precio excede $250.00
					precio = 220;						//Solo se paga $250.00
				}
			}
		}else {
			dias = hrs/24;								//Calcular número de días estacionado
			restoHrs = hrs%24;							//Obtenemos residuo de horas
			System.out.println("Su auto estuvo: " + dias + " días y " + restoHrs + " horas");
			precioResto = restoHrs*12;					//Las horas restantes se cobran en $15.00
			if(precioResto>=220) {
				precioResto = 220;
			}
			precio = dias * 220 + precioResto;			//Se cobran $250.00 por días + horas restantes
		}
		return precio;
	}
	
	//---------Método calcularPrecioClienteOcasional--------
		public static double CalcularPrecioOcasional (int Hrs) {
			//--Declaración de variables--
			double Precio = 0;
			double PrecioResto = 0;
			int RestoHrs = 0;
			int Dias = 0;
			
			if (Hrs<24) {
				if (Hrs<=3) {								//Si las horas son menor o igual a 3
					Precio = Hrs* 20;						//pagar $20.00 la hora
				}else {
					Precio = ((3*20) + ((Hrs - 3) * 15));	//Son más de 3 horas, las 3 primeras horas se cobran en $20.00 y las demás en $15.00
					if (Precio>=250) {						//Sí el precio excede $250.00
						Precio = 250;						//Solo se paga $250.00
					}
				}
			}else {
				Dias = Hrs/24;								//Calcular número de días estacionado
				RestoHrs = Hrs%24;							//Obtenemos residuo de horas
				System.out.println("Su auto estuvo: " + Dias + " días y " + RestoHrs + " horas");
				PrecioResto = RestoHrs*15;					//Las horas restantes se cobran en $15.00
				if(PrecioResto>=250) {
					PrecioResto = 250;
				}
				Precio = Dias * 250 + PrecioResto;			//Se cobran $250.00 por días + horas restantes
			}
			return Precio;
		}
		
}
